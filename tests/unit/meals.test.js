// Unit checks for meal rises. Readings are synthetic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../../src/config/insulin.js';
import {
  averageDailyCarbs,
  mealAt,
  mealRises,
  meals,
  totalCarbs,
} from '../../src/lib/meals.js';
import { dailyStretches } from '../../src/lib/insulinTotals.js';

const MINUTE_MS = 60_000;
const at = (hour, minute = 0) => new Date(2026, 10, 20, hour, minute);

function readings(start, minutes, valueAt) {
  return Array.from({ length: minutes / 5 + 1 }, (_, index) => ({
    timestamp: new Date(start.getTime() + index * 5 * MINUTE_MS),
    value: valueAt(index * 5),
  }));
}

const bolus = (time, { carbs = 40, notes = 'Standard Bolus' } = {}) => ({
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  created_at: time.toISOString(),
  insulin: 4,
  carbs,
  notes,
});

// 6 at 12:00, up to 11 at 13:00, back to 7 by 15:00
const lunch = readings(at(11), 300, (minute) => {
  const sinceMeal = minute - 60;
  if (sinceMeal <= 0) return 6;
  if (sinceMeal <= 60) return 6 + (sinceMeal / 60) * 5;
  return Math.max(7, 11 - ((sinceMeal - 60) / 60) * 2);
});

test('meals keep manual boluses with carbs only', () => {
  const list = meals([
    bolus(at(12)),
    bolus(at(13), { carbs: 0 }),
    bolus(at(14), { notes: INSULIN_AUTOMATIC_BOLUS_NOTE }),
  ]);
  assert.deepEqual(list, [
    { time: at(12).getTime(), carbs: 40, extended: false, bolusId: null },
  ]);
});

test('active extended bolus keeps its meal at delivery start without duplicates', () => {
  const extendedStart = at(12, 10);
  const activeExtended = {
    ...bolus(extendedStart, { notes: INSULIN_EXTENDED_BOLUS_NOTE }),
    bolusStartedAt: at(12).toISOString(),
    created_at: extendedStart.toISOString(),
    extendedActive: true,
    extendedBolusId: 'extended-12',
    extendedStart: extendedStart.toISOString(),
    insulin: 0,
  };
  const upfront = {
    ...bolus(at(12)),
    extendedBolusId: 'extended-12',
  };
  const expected = [
    {
      time: at(12).getTime(),
      carbs: 40,
      extended: true,
      bolusId: 'extended-12',
    },
  ];

  assert.deepEqual(meals([activeExtended]), expected);
  assert.deepEqual(meals([upfront, activeExtended]), expected);
  assert.deepEqual(
    meals([{ ...activeExtended, extendedActive: false }]),
    expected,
  );
});

test('a meal rise finds its peak and time to peak', () => {
  const [rise] = mealRises(lunch, [bolus(at(12))], { now: at(16) });
  assert.equal(rise.start.value, 6);
  assert.equal(rise.peak.value, 11);
  assert.equal(rise.rise, 5);
  assert.equal(rise.minutesToPeak, 60);
  assert.equal(rise.outcome, 'peak');
});

test('an open window reports the highest so far', () => {
  const [rise] = mealRises(lunch, [bolus(at(12))], { now: at(12, 30) });
  assert.equal(rise.outcome, 'open');
  assert.equal(rise.peak.value, 8.5);
});

test('a next meal while still rising cuts the rise short', () => {
  const [first] = mealRises(lunch, [bolus(at(12)), bolus(at(12, 30))], {
    now: at(16),
  });
  assert.equal(first.windowEnd, at(12, 30).getTime());
  assert.equal(first.peak.value, 8.5);
  assert.equal(first.outcome, 'cut-short');
});

test('a next meal after the peak keeps it a peak', () => {
  const [first] = mealRises(lunch, [bolus(at(12)), bolus(at(14))], {
    now: at(16),
  });
  assert.equal(first.peak.value, 11);
  assert.equal(first.outcome, 'peak');
});

test('less than the minimum rise is no clear rise', () => {
  const falling = readings(at(11), 300, (minute) => 12 - minute / 60);
  const [rise] = mealRises(falling, [bolus(at(12))], { now: at(16) });
  assert.equal(rise.outcome, 'no-clear-rise');
  assert.ok(rise.rise < 1);
  const [early] = mealRises(falling, [bolus(at(12))], { now: at(12, 20) });
  assert.equal(early.outcome, 'no-rise-yet');
});

test('a sensor gap leaves the rise out', () => {
  const gappy = lunch.filter(
    ({ timestamp }) => timestamp < at(12, 10) || timestamp > at(14, 30),
  );
  const [rise] = mealRises(gappy, [bolus(at(12))], { now: at(16) });
  assert.equal(rise.peak, null);
});

test('no reading near the meal leaves the rise out', () => {
  const late = lunch.filter(({ timestamp }) => timestamp > at(12, 15));
  const [rise] = mealRises(late, [bolus(at(12))], { now: at(16) });
  assert.equal(rise.peak, null);
});

test('mealAt finds the meal whose window holds a time', () => {
  const rises = mealRises(lunch, [bolus(at(12))], { now: at(16) });
  assert.equal(mealAt(rises, at(13, 30).getTime()), rises[0]);
  assert.equal(mealAt(rises, at(11, 30).getTime()), null);
  assert.equal(mealAt(rises, at(15, 30).getTime()), null);
});

test('totalCarbs sums meal carbs inside the window only', () => {
  const treatments = [
    bolus(at(8), { carbs: 30 }),
    bolus(at(12), { carbs: 45 }),
    bolus(at(13), { carbs: 20, notes: INSULIN_AUTOMATIC_BOLUS_NOTE }),
    bolus(at(18), { carbs: 60 }),
  ];
  assert.equal(totalCarbs(treatments, at(8).getTime(), at(18).getTime()), 105);
  assert.equal(totalCarbs([], at(0).getTime(), at(23).getTime()), 0);
});

test('averageDailyCarbs skips stretches with too little pump data', () => {
  const end = at(20).getTime();
  const DAY_MS = 24 * 60 * MINUTE_MS;
  const pumpRecords = (from, to) => {
    const records = [];
    for (let time = from; time <= to; time += 10 * MINUTE_MS)
      records.push({
        created_at: new Date(time).toISOString(),
        dailyTotalBasal:
          (time - new Date(time).setHours(0, 0, 0, 0)) / 3_600_000,
      });
    return records;
  };
  const treatments = [
    bolus(at(12), { carbs: 60 }),
    // Inside a sync gap: this stretch has two hours of records only.
    bolus(new Date(end - DAY_MS - 60 * MINUTE_MS), { carbs: 90 }),
    bolus(new Date(end - 2 * DAY_MS - 60 * MINUTE_MS), { carbs: 40 }),
  ];
  const records = [
    ...pumpRecords(end - DAY_MS, end),
    ...pumpRecords(end - DAY_MS - 2 * 60 * MINUTE_MS, end - DAY_MS - MINUTE_MS),
    ...pumpRecords(end - 3 * DAY_MS, end - 2 * DAY_MS),
    // Records without any bolus: the boluses are missing.
    ...pumpRecords(end - 4 * DAY_MS, end - 3 * DAY_MS - MINUTE_MS),
  ];
  const stretches = dailyStretches(records, treatments, end, 7);
  assert.equal(averageDailyCarbs(treatments, stretches, 7), 50);
  assert.equal(averageDailyCarbs(treatments, stretches, 1), 60);
  assert.equal(averageDailyCarbs([], dailyStretches([], [], end, 7), 7), null);
});
