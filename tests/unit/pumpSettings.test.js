// Unit checks for pump settings history and before/after comparisons.
// Profiles and readings are synthetic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  changedRanges,
  compareSettingsChanges,
  groupChanges,
  settingsHistory,
  settingsSnapshot,
  summarizeSettingsOutcome,
} from '../../src/lib/pumpSettings.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const day = (n) => new Date(Date.UTC(2026, 9, 1) + n * DAY_MS);

const schedule = (...values) =>
  values.map(([time, value]) => ({
    time,
    timeAsSeconds: Number(time.slice(0, 2)) * 3600,
    value,
  }));

function profile(n, { carbs = 4, sens = 32, name = 'Pump', dia = '5.0' }) {
  return {
    defaultProfile: name,
    created_at: day(n).toISOString(),
    store: {
      [name]: {
        dia,
        units: 'mg/dl',
        basal: schedule(['00:00', 1], ['12:00', 1.3]),
        carbratio: schedule(['00:00', 4], ['15:00', carbs]),
        sens: schedule(['00:00', sens]),
        target_low: schedule(['00:00', 80]),
        target_high: schedule(['00:00', 200]),
      },
    },
  };
}

// Readings every 5 minutes from day `from` to day `to`, all at `value`.
function readings(from, to, value) {
  const list = [];
  for (let time = day(from).getTime(); time < day(to).getTime();) {
    time += 5 * 60 * 1000;
    list.push({ timestamp: new Date(time), value });
  }
  return list;
}

test('snapshot converts glucose settings to mmol/L', () => {
  const snapshot = settingsSnapshot(profile(0, {}));
  assert.equal(snapshot.dia, 5);
  assert.equal(snapshot.schedules.correctionFactor[0].value, 1.8);
  assert.equal(snapshot.schedules.targetLow[0].value, 4.4);
  assert.deepEqual(snapshot.schedules.basal, [
    { seconds: 0, value: 1 },
    { seconds: 43200, value: 1.3 },
  ]);
});

test('history lists only real changes, oldest first', () => {
  const { current, changes } = settingsHistory([
    profile(20, { carbs: 5, sens: 36 }),
    profile(0, {}),
    profile(10, {}),
  ]);
  assert.equal(current.time.getTime(), day(20).getTime());
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0].changes.carbRatio, [
    { seconds: 54000, from: 4, to: 5 },
  ]);
  assert.equal(changes[0].changes.correctionFactor[0].to, 2);
  assert.equal(changes[0].changes.basal, undefined);
});

test('history marks a profile switch', () => {
  const { changes } = settingsHistory([
    profile(0, {}),
    profile(1, { name: 'Sick' }),
  ]);
  assert.deepEqual(changes[0].changes.profile, { from: 'Pump', to: 'Sick' });
});

test('changes closer than the minimum are grouped', () => {
  const changes = [0, 30, 32, 36, 50].map((n) => ({
    time: day(n),
    changes: {},
  }));
  const groups = groupChanges(changes, 7);
  assert.deepEqual(
    groups.map((group) => [group.start, group.end].map((d) => d.getTime())),
    [
      [day(0), day(0)],
      [day(30), day(36)],
      [day(50), day(50)],
    ].map((pair) => pair.map((d) => d.getTime())),
  );
});

test('comparison uses whole windows on each side of a group', () => {
  const groups = groupChanges(
    [30, 32].map((n) => ({ time: day(n), changes: {} })),
  );
  const data = [...readings(0, 30, 12), ...readings(32, 60, 7)];
  const [result] = compareSettingsChanges(groups, data, { now: day(60) });
  assert.equal(result.before.status, 'ready');
  assert.equal(result.before.days, 14);
  assert.equal(result.before.summary.above, 1);
  assert.equal(result.after.status, 'ready');
  assert.equal(result.after.summary.inRange, 1);
});

test('a recent change waits for enough days after it', () => {
  const groups = groupChanges([{ time: day(30), changes: {} }]);
  const [result] = compareSettingsChanges(groups, readings(0, 33, 7), {
    now: day(33),
  });
  assert.equal(result.after.status, 'too-short');
  assert.equal(result.afterPending, true);
});

test('a side with too little sensor wear shows no numbers', () => {
  const groups = groupChanges([{ time: day(30), changes: {} }]);
  const sparse = readings(16, 30, 7).filter((_, index) => index % 3 === 0);
  const [result] = compareSettingsChanges(
    groups,
    [...sparse, ...readings(30, 50, 7)],
    { now: day(50) },
  );
  assert.equal(result.before.status, 'low-wear');
  assert.equal(result.after.status, 'ready');
});

test('before never reaches past the previous change', () => {
  const groups = groupChanges(
    [10, 20].map((n) => ({ time: day(n), changes: {} })),
  );
  const [latest, earlier] = compareSettingsChanges(groups, readings(0, 40, 7), {
    now: day(40),
  });
  assert.equal(latest.before.days, 10);
  assert.equal(earlier.after.days, 10);
});

test('the Nightscout placeholder is ignored once the pump has uploaded', () => {
  const pump = (n, options) => ({
    ...profile(n, options),
    enteredBy: 'Pump (tconnectsync)',
  });
  const { changes } = settingsHistory([
    profile(0, { name: 'Default', carbs: 10 }),
    pump(1, {}),
    pump(5, { carbs: 5 }),
  ]);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].time.getTime(), day(5).getTime());
});

test('history keeps the settings before the last change', () => {
  const { previous } = settingsHistory([
    profile(0, {}),
    profile(5, { carbs: 5 }),
    profile(6, { carbs: 5 }),
  ]);
  assert.equal(previous.time.getTime(), day(0).getTime());
});

// Readings every 5 minutes from day `from` to day `to`, valued by the hour
// of day.
function readingsBy(from, to, valueAt) {
  return readings(from, to, 0).map((reading) => ({
    ...reading,
    value: valueAt(reading.timestamp.getHours()),
  }));
}

const pumpProfile = (n, options) => ({
  ...profile(n, options),
  enteredBy: 'Pump (tconnectsync)',
});

test('changed ranges cover each stretch of the day that differs', () => {
  const { changes } = settingsHistory([
    pumpProfile(0, {}),
    pumpProfile(10, { carbs: 5 }),
  ]);
  assert.deepEqual(
    changedRanges(changes[0].before, changes[0].after).map(
      ({ name, start, end, from, to }) => [name, start, end, from, to],
    ),
    [['carbRatio', 15 * 3600, 24 * 3600, 4, 5]],
  );
});

test('the outcome waits for enough days after a change', () => {
  const history = settingsHistory([
    pumpProfile(0, {}),
    pumpProfile(30, { carbs: 5 }),
  ]);
  const outcome = summarizeSettingsOutcome(history, readings(0, 33, 7), {
    now: day(33),
  });
  assert.equal(outcome.status, 'collecting');
  assert.equal(outcome.values.daysSoFar, 3);
});

test('the outcome compares only the parts of the day a change touched', () => {
  const history = settingsHistory([
    pumpProfile(0, {}),
    pumpProfile(30, { carbs: 5 }),
  ]);
  // Mornings stay high throughout; afternoons and evenings go from high to
  // in range after the change.
  const data = [
    ...readingsBy(0, 30, () => 12),
    ...readingsBy(30, 50, (hour) => (hour >= 12 ? 7 : 12)),
  ];
  const outcome = summarizeSettingsOutcome(history, data, { now: day(50) });
  assert.equal(outcome.status, 'ready');
  assert.equal(outcome.verdict, 'better');
  assert.deepEqual(
    outcome.values.parts.map(({ id }) => id),
    ['afternoon', 'evening'],
  );
  assert.equal(outcome.values.after.inRange, 1);
});

test('more lows needs time below to miss its goal', () => {
  const history = settingsHistory([
    pumpProfile(0, { dia: '4.0' }),
    pumpProfile(30, { dia: '5.0' }),
  ]);
  // One hour a day below range after the change: about 4%
  const data = [
    ...readingsBy(0, 30, () => 7),
    ...readingsBy(30, 50, (hour) => (hour === 3 ? 3 : 7)),
  ];
  const outcome = summarizeSettingsOutcome(history, data, { now: day(50) });
  assert.equal(outcome.values.parts, null);
  assert.equal(outcome.verdict, 'more-lows');
});

test('a rise in lows is flagged while still within goal', () => {
  const history = settingsHistory([
    pumpProfile(0, {}),
    pumpProfile(30, { carbs: 5 }),
  ]);
  // 15 minutes a day below range in the parts compared: about 2%
  const data = [
    ...readingsBy(0, 30, () => 12),
    ...readingsBy(30, 50, () => 7).map((reading) =>
      reading.timestamp.getHours() === 13 && reading.timestamp.getMinutes() < 15
        ? { ...reading, value: 3 }
        : reading,
    ),
  ];
  const outcome = summarizeSettingsOutcome(history, data, { now: day(50) });
  assert.equal(outcome.verdict, 'better');
  assert.equal(outcome.values.lowsRose, true);
});

test('the outcome leaves once it has been shown long enough', () => {
  const history = settingsHistory([
    pumpProfile(0, {}),
    pumpProfile(30, { carbs: 5 }),
  ]);
  assert.equal(
    summarizeSettingsOutcome(history, readings(0, 90, 7), { now: day(90) }),
    null,
  );
});
