// Unit checks for Patterns card detectors. Readings are synthetic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
  INSULIN_OVERRIDE_NOTES,
} from '../../src/config/insulin.js';
import {
  bolusOutcomes,
  detectBasalPattern,
  detectBolusSettings,
  detectExtendedMissPattern,
  detectOvernightPattern,
  detectUnloggedRises,
  hourlyShares,
} from '../../src/lib/detectPatterns.js';
import { GLUCOSE_STATES } from '../../src/config/glucose.js';
import { summarizePatterns } from '../../src/lib/glucoseAnalytics.js';

const MINUTE_MS = 60_000;

const at = (day, hour, minute = 0) => new Date(2026, 10, day, hour, minute);

// Readings every 5 minutes from `start` for `minutes`, valued by `valueAt`
// (minutes since start).
function readings(start, minutes, valueAt) {
  return Array.from({ length: minutes / 5 + 1 }, (_, index) => ({
    timestamp: new Date(start.getTime() + index * 5 * MINUTE_MS),
    value: valueAt(index * 5),
  }));
}

const bolus = (time, { automatic = false, carbs = 0 } = {}) => ({
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  created_at: time.toISOString(),
  insulin: 2,
  carbs,
  notes: automatic ? INSULIN_AUTOMATIC_BOLUS_NOTE : '',
});

// A rise from 6 to 10.5 between 12:00 and 12:40, flat around it
const riseDay = readings(at(20, 10), 240, (minute) =>
  minute < 120 ? 6 : minute <= 160 ? 6 + ((minute - 120) / 40) * 4.5 : 10.5,
);

test('a quick rise with no bolus logged is flagged', () => {
  const rises = detectUnloggedRises(riseDay, [], at(20, 14));
  assert.equal(rises.length, 1);
  assert.equal(rises[0].from, 6);
  assert.equal(rises[0].to, 10.5);
});

test('a bolus around the rise explains it', () => {
  const rises = detectUnloggedRises(
    riseDay,
    [bolus(at(20, 11, 30))],
    at(20, 14),
  );
  assert.equal(rises.length, 0);
});

test('an automatic bolus does not explain a rise', () => {
  const rises = detectUnloggedRises(
    riseDay,
    [bolus(at(20, 12, 20), { automatic: true })],
    at(20, 14),
  );
  assert.equal(rises.length, 1);
});

test('a rise after the last pump sync is not judged', () => {
  assert.equal(detectUnloggedRises(riseDay, [], at(20, 12, 5)).length, 0);
  assert.equal(detectUnloggedRises(riseDay, [], null).length, 0);
});

test('a rise right after a low is left out', () => {
  const afterLow = readings(at(20, 11), 120, (minute) =>
    minute < 60 ? 3.5 : Math.min(3.5 + ((minute - 60) / 30) * 4, 7.5),
  );
  assert.equal(detectUnloggedRises(afterLow, [], at(20, 14)).length, 0);
});

test('bolus outcomes split in range, still high and went low', () => {
  const day = readings(at(20, 7), 14 * 60, (minute) => {
    if (minute >= 300 && minute < 500) return minute < 330 ? 7 : 12; // high
    if (minute >= 540 && minute < 740) return minute < 600 ? 6 : 3.5; // low
    return 8;
  });
  const outcomes = bolusOutcomes(day, [
    bolus(at(20, 8)),
    bolus(at(20, 12, 5)),
    bolus(at(20, 16, 5)),
  ]);
  assert.equal(outcomes.length, 3);
  assert.equal(outcomes[0].value, 8);
  assert.deepEqual(
    outcomes.map(({ state, wentLow }) => [state.id, wentLow]),
    [
      ['in-range', false],
      ['high', false],
      ['low', true],
    ],
  );
});

// Nights 1–14 of November 2026, each 0:00–5:00, valued by `valueAt(night,
// minute)`.
function nights(valueAt, count = 14) {
  return Array.from({ length: count }, (_, index) =>
    readings(at(index + 1, 0), 295, (minute) => valueAt(index, minute)),
  ).flat();
}
const morning = at(14, 9);

test('steady quiet nights read as steady', () => {
  const pattern = detectOvernightPattern(
    nights(() => 6.5),
    [],
    morning,
    morning,
  );
  assert.equal(pattern.windows, 14);
  assert.equal(pattern.direction, 'steady');
});

test('nights drifting up read as high', () => {
  const pattern = detectOvernightPattern(
    nights((_, minute) => 6 + minute / 100),
    [],
    morning,
    morning,
  );
  assert.equal(pattern.direction, 'high');
  assert.ok(pattern.typicalDrift >= 2.5);
});

test('Control-IQ corrections count as running high', () => {
  const corrections = Array.from({ length: 10 }, (_, index) =>
    bolus(at(index + 1, 2), { automatic: true }),
  );
  const pattern = detectOvernightPattern(
    nights(() => 7),
    corrections,
    morning,
    morning,
  );
  assert.equal(pattern.corrections, 10);
  assert.equal(pattern.direction, 'high');
});

test('lows on a quarter of quiet nights read as low', () => {
  const pattern = detectOvernightPattern(
    nights((night, minute) => (night < 4 && minute > 200 ? 3.5 : 6.5)),
    [],
    morning,
    morning,
  );
  assert.equal(pattern.low, 4);
  assert.equal(pattern.direction, 'low');
});

test('nights with a late bolus are not quiet', () => {
  const lateBoluses = Array.from({ length: 10 }, (_, index) =>
    bolus(at(index + 1, 0, 30)),
  );
  assert.equal(
    detectOvernightPattern(
      nights(() => 6.5),
      lateBoluses,
      morning,
      morning,
    ),
    null,
  );
});

// Days 1–14 of November 2026, 5:00–24:00, with a breakfast bolus at 8:00
// and quiet afternoons from 12:00, valued by `valueAt(day, minute)` (minutes
// since 5:00).
function days(valueAt, count = 14) {
  return Array.from({ length: count }, (_, index) =>
    readings(at(index + 1, 5), 19 * 60 - 5, (minute) => valueAt(index, minute)),
  ).flat();
}
const breakfasts = Array.from({ length: 14 }, (_, index) =>
  bolus(at(index + 1, 8), { carbs: 40 }),
);
const lateNight = at(14, 23, 59);

test('steady stretches between meals give no basal direction to show', () => {
  const pattern = detectBasalPattern(
    days(() => 6.5),
    breakfasts,
    lateNight,
    lateNight,
  );
  // Two stretches a day: 5:00–7:00, and 12:00–14:00, 4 hours after breakfast
  assert.equal(pattern.windows, 28);
  assert.equal(pattern.direction, 'steady');
});

test('drifting up between meals reads as high', () => {
  // Rises 2 mmol/L over each quiet window from 12:00 (minute 420)
  const pattern = detectBasalPattern(
    days((_, minute) =>
      minute >= 420 && minute < 540 ? 6 + (minute - 420) / 60 : 6,
    ),
    breakfasts,
    lateNight,
    lateNight,
  );
  assert.equal(pattern.high, 14);
  assert.equal(pattern.direction, 'high');
});

test('lows between meals read as low', () => {
  const pattern = detectBasalPattern(
    days((day, minute) =>
      day < 7 && minute > 480 && minute < 520 ? 3.5 : 6.5,
    ),
    breakfasts,
    lateNight,
    lateNight,
  );
  assert.equal(pattern.low, 7);
  assert.equal(pattern.direction, 'low');
});

test('stretches during or soon after an insulin stop are not read as basal', () => {
  // Insulin stopped 11:30–12:00 on the first 7 days
  const stops = Array.from({ length: 7 }, (_, index) => ({
    start: at(index + 1, 11, 30).getTime(),
    end: at(index + 1, 12).getTime(),
  }));
  const pattern = detectBasalPattern(
    days(() => 6.5),
    breakfasts,
    lateNight,
    lateNight,
    stops,
  );
  assert.equal(pattern.windows, 21);
});

test('a quick rise with no bolus is not read as basal', () => {
  // A 4 mmol/L climb from 12:30 every day, like an unlogged snack
  const pattern = detectBasalPattern(
    days((_, minute) =>
      minute >= 450 && minute < 480
        ? 6 + ((minute - 450) / 30) * 4
        : minute >= 480 && minute < 540
          ? 10
          : 6,
    ),
    breakfasts,
    lateNight,
    lateNight,
  );
  assert.equal(pattern.windows, 14);
  assert.equal(pattern.direction, 'steady');
});

test('the patterns puts lows first and keeps its receipts', () => {
  const now = at(20, 18);
  const day = readings(at(20, 0), 18 * 60, (minute) => {
    if (minute >= 600 && minute < 720) return minute < 660 ? 6 : 3.5;
    if (minute >= 840 && minute < 880) return 6 + ((minute - 840) / 40) * 4.5;
    return minute >= 880 ? 10.5 : 6;
  });
  const patterns = summarizePatterns(day, [bolus(at(20, 10, 5))], {
    now,
    pumpSyncedAt: now,
  });
  assert.deepEqual(
    patterns.today.map(({ kind }) => kind),
    ['bolus-outcomes', 'unlogged-rise'],
  );
  assert.equal(patterns.today[0].values.wentLow, 1);
  assert.equal(patterns.today[1].window.start.getHours(), 14);
});

test('a daytime part that misses its goal over two weeks joins the patterns, nights left out', () => {
  const now = at(14, 23, 30);
  // High every afternoon and every night, in range otherwise
  const twoWeeks = readings(at(1, 0), 14 * 24 * 60 - 60, (minute) => {
    const hour = Math.floor(minute / 60) % 24;
    return (hour >= 12 && hour < 17) || hour < 5 ? 12 : 6.5;
  });
  const { lately } = summarizePatterns(twoWeeks, [], { now });
  assert.equal(lately.length, 1);
  assert.equal(lately[0].kind, 'day-part');
  assert.deepEqual(
    lately[0].values.parts.map(({ partId }) => partId),
    ['afternoon'],
  );
  assert.equal(lately[0].values.direction, 'high');
});

test('daytime parts that miss the same goal share one pattern, in day order', () => {
  const now = at(14, 23, 30);
  // Evenings run higher than afternoons; mornings stay in range
  const twoWeeks = readings(at(1, 0), 14 * 24 * 60 - 60, (minute) => {
    const hour = Math.floor(minute / 60) % 24;
    if (hour >= 17) return 12;
    return hour >= 12 && hour < 15 ? 12 : 6.5;
  });
  const { lately } = summarizePatterns(twoWeeks, [], { now });
  assert.equal(lately.length, 1);
  assert.deepEqual(
    lately[0].values.parts.map(({ partId }) => partId),
    ['afternoon', 'evening'],
  );
  assert.equal(
    lately[0].sampleSize,
    lately[0].values.parts.reduce((sum, part) => sum + part.sampleSize, 0),
  );
});

// High from 15:15 until 17:00 (minutes 615–720 since 5:00), level otherwise;
// `drift` adds a rise over the quiet window from 12:00 (minute 420).
const highAfternoons = ({ drift = 0 } = {}) =>
  days((_, minute) => {
    if (minute > 610 && minute < 720) return 12;
    if (minute >= 420 && minute < 540)
      return 6.5 + ((minute - 420) / 120) * drift;
    return minute >= 540 && minute < 610 ? 6.5 + drift : 6.5;
  });
const lunches = Array.from({ length: 14 }, (_, index) =>
  bolus(at(index + 1, 15), { carbs: 50 }),
);

test('highs after meals with level stretches between read as meal highs', () => {
  const { lately } = summarizePatterns(
    highAfternoons(),
    [...breakfasts, ...lunches],
    { now: lateNight, pumpSyncedAt: lateNight },
  );
  const { cause } = lately[0].values;
  assert.equal(lately[0].values.direction, 'high');
  assert.equal(cause.lead, 'meals');
  assert.equal(cause.afterMeals, 1);
  assert.equal(cause.stacked, null);
  assert.equal(cause.between.direction, 'steady');
});

test('highs after meals with drift between them report the drift', () => {
  const { lately } = summarizePatterns(
    highAfternoons({ drift: 2 }),
    [...breakfasts, ...lunches],
    { now: lateNight, pumpSyncedAt: lateNight },
  );
  assert.equal(lately[0].values.cause.between.direction, 'high');
});

test('a high that began after a meal counts for the meal however long it lasts', () => {
  // High from 15:15 until 19:00, past the 3 hours after lunch
  const longHighs = days((_, minute) =>
    minute > 610 && minute < 840 ? 12 : 6.5,
  );
  const { lately } = summarizePatterns(longHighs, [...breakfasts, ...lunches], {
    now: lateNight,
    pumpSyncedAt: lateNight,
  });
  assert.equal(lately[0].values.cause.afterMeals, 1);
});

test('highs with no meal before them read as between meals', () => {
  const { lately } = summarizePatterns(highAfternoons(), breakfasts, {
    now: lateNight,
    pumpSyncedAt: lateNight,
  });
  assert.equal(lately[0].values.cause.lead, 'between-meals');
});

test('stacked meals before highs are noted', () => {
  const snacks = lunches.map((lunch) => ({
    ...lunch,
    created_at: new Date(
      new Date(lunch.created_at).getTime() - 30 * MINUTE_MS,
    ).toISOString(),
  }));
  const { lately } = summarizePatterns(
    highAfternoons(),
    [...breakfasts, ...lunches, ...snacks],
    { now: lateNight, pumpSyncedAt: lateNight },
  );
  assert.ok(lately[0].values.cause.stacked > 0.2);
});

// A noon meal each day of November 1–6, extended for 2 hours. `valueAt`
// gives the glucose at minutes since 11:00.
const extendedDays = [1, 2, 3, 4, 5, 6];
const extendedMeal = (day, extra = {}) => ({
  ...bolus(at(day, 14), { carbs: 60 }),
  bolusStartedAt: at(day, 12).toISOString(),
  extendedStart: at(day, 12).toISOString(),
  extendedBolusId: `extended-${day}`,
  notes: INSULIN_EXTENDED_BOLUS_NOTE,
  ...extra,
});
const missPattern = (valueAt, extra) =>
  detectExtendedMissPattern(
    extendedDays.flatMap((day) =>
      readings(at(day, 11), 360, (minute) => valueAt(minute, day)),
    ),
    extendedDays.map((day) => extendedMeal(day, extra)),
    at(10, 12),
    at(10, 12),
  );
const highAt15 = (minute, day) => (day <= 4 && minute === 240 ? 12 : 6);

test('extended boluses that often end high make a pattern', () => {
  const pattern = missPattern(highAt15);
  assert.equal(pattern.miss, 'high-after');
  assert.equal(pattern.count, 4);
  assert.equal(pattern.meals, 6);
});

test('lows while the extension runs come first', () => {
  const pattern = missPattern((minute, day) =>
    minute === 120 && day <= 3 ? 3 : highAt15(minute, day),
  );
  assert.equal(pattern.miss, 'low-during');
  assert.equal(pattern.count, 3);
});

test('an occasional miss makes no pattern', () => {
  assert.equal(
    missPattern((minute, day) => (day === 1 && minute === 240 ? 12 : 6)),
    null,
  );
});

test('a completed record is judged from when the bolus was requested', () => {
  // Low at 13:00, during an extension whose record is timed at its 14:00 end
  const pattern = missPattern((minute) => (minute === 120 ? 3 : 6));
  assert.equal(pattern.miss, 'low-during');
  assert.equal(pattern.times[0].getHours(), 12);
});

test('boluses stopped early are left out', () => {
  assert.equal(missPattern(highAt15, { extendedRequested: 4 }), null);
});

// A manual bolus with the pump's split into meal and correction insulin
const splitBolus = (
  time,
  { carbs = 0, food = 0, correction = 0, notes = '' },
) => ({
  ...bolus(time, { carbs }),
  foodBolus: food,
  correctionBolus: correction,
  notes,
});
// Meals at 12:00 (minute 420 since 5:00) on the first `count` days
const noonMeals = (count, split = { carbs: 40, food: 4 }) =>
  Array.from({ length: count }, (_, index) =>
    splitBolus(at(index + 1, 12), split),
  );
// Corrections at 18:00 (minute 780), given while high
const eveningCorrections = (count, split = { correction: 1.5 }) =>
  Array.from({ length: count }, (_, index) =>
    splitBolus(at(index + 1, 18), split),
  );
// Level at 6.5; high from 12:30 to 15:30 after the meal, and from 17:30
// until `correctedAt` (minutes since 5:00) around the correction.
const bolusDays = ({ correctedAt = 1000 } = {}) =>
  days((_, minute) =>
    (minute >= 450 && minute < 630) || (minute >= 750 && minute < correctedAt)
      ? 12
      : 6.5,
  );

// Pump settings as settingsHistory gives them: carb ratios from midnight,
// 11:00 and 17:00, one correction factor for the whole day.
const snapshot = (noonRatio = 8) => ({
  time: at(1, 0),
  profileName: 'A',
  dia: 5,
  schedules: {
    basal: [{ seconds: 0, value: 1 }],
    carbRatio: [
      { seconds: 0, value: 10 },
      { seconds: 11 * 3600, value: noonRatio },
      { seconds: 17 * 3600, value: 9 },
    ],
    correctionFactor: [{ seconds: 0, value: 2 }],
  },
});
const pumpSettings = { current: snapshot(), changes: [] };
const detect = (treatments, { settings = pumpSettings, ...options } = {}) =>
  detectBolusSettings(options.readings ?? bolusDays(), treatments, {
    end: lateNight,
    pumpSyncedAt: options.pumpSyncedAt ?? lateNight,
    settings,
  });
const groupOf = (result, group) =>
  result?.groups.find((candidate) => candidate.group === group) ?? null;

test('meal-only boluses that stay high point to the carb ratio segment they fell in', () => {
  const meal = groupOf(detect(noonMeals(10)), 'meal');
  assert.equal(meal.setting, 'carbRatio');
  assert.deepEqual(meal.segment, { start: 11 * 3600, end: 17 * 3600 });
  assert.equal(meal.boluses, 10);
  assert.equal(meal.high, 10);
  assert.equal(meal.direction, 'high');
  assert.equal(groupOf(detect(noonMeals(10)), 'correction'), null);
});

test('boluses from before their segment last changed are left out', () => {
  const changedAt = (day, noonRatio) => ({
    current: snapshot(),
    changes: [
      { time: at(day, 0), before: snapshot(noonRatio), after: snapshot() },
    ],
  });
  // The 11:00 ratio changed on day 6, so only 5 meals are on it.
  assert.equal(detect(noonMeals(10), { settings: changedAt(6, 7) }), null);
  // A change elsewhere in the day leaves the noon meals counted.
  assert.equal(
    groupOf(detect(noonMeals(10), { settings: changedAt(6, 8) }), 'meal')
      .boluses,
    10,
  );
});

test('the settings the pump recorded with a bolus decide whether it counts', () => {
  const recorded = (boluses, fields) =>
    boluses.map((item) => ({ ...item, ...fields }));
  const olderRatio = {
    current: snapshot(),
    changes: [{ time: at(20, 0), before: snapshot(7), after: snapshot() }],
  };
  // Synced late: the pump already used today's ratio.
  const meals = recorded(noonMeals(10), { carbRatio: 8 });
  assert.equal(
    groupOf(detect(meals, { settings: olderRatio }), 'meal').boluses,
    10,
  );
  assert.equal(detect(recorded(noonMeals(10), { carbRatio: 7 })), null);
  // 36 mg/dL is 2.0 mmol/L
  const factor = (correctionFactor) =>
    detect(recorded(eveningCorrections(10), { correctionFactor }));
  assert.equal(groupOf(factor(36), 'correction').boluses, 10);
  assert.equal(factor(45), null);
});

test('corrections that land in range read as steady, ones that stay high point to the correction factor', () => {
  const landed = groupOf(
    detect(eveningCorrections(10), {
      readings: bolusDays({ correctedAt: 840 }),
    }),
    'correction',
  );
  assert.equal(landed.direction, 'steady');
  assert.equal(landed.inRange, 10);
  assert.equal(landed.segment, null);

  const { lately } = summarizePatterns(bolusDays(), eveningCorrections(10), {
    now: lateNight,
    pumpSyncedAt: lateNight,
    settings: pumpSettings,
  });
  const line = lately.find(({ kind }) => kind === 'bolus-setting');
  assert.equal(line.values.setting, 'correctionFactor');
  assert.equal(line.values.direction, 'high');
});

test('corrections group by correction factor time slot and skip ones from before it changed', () => {
  const withFactors = (eveningFactor) => ({
    ...snapshot(),
    schedules: {
      ...snapshot().schedules,
      correctionFactor: [
        { seconds: 0, value: 2 },
        { seconds: 15 * 3600, value: eveningFactor },
      ],
    },
  });
  const settings = { current: withFactors(3), changes: [] };
  const correction = groupOf(
    detect(eveningCorrections(10), { settings }),
    'correction',
  );
  assert.deepEqual(correction.segment, { start: 15 * 3600, end: 0 });
  assert.equal(correction.boluses, 10);

  const changed = {
    current: withFactors(3),
    changes: [
      { time: at(6, 0), before: withFactors(2.5), after: withFactors(3) },
    ],
  };
  assert.equal(detect(eveningCorrections(10), { settings: changed }), null);
});

test('corrections look back 90 days, meals 30', () => {
  const fiveWeeksOn = new Date(2026, 11, 19);
  const result = detectBolusSettings(
    bolusDays(),
    [...noonMeals(10), ...eveningCorrections(10)],
    { end: fiveWeeksOn, pumpSyncedAt: fiveWeeksOn, settings: pumpSettings },
  );
  assert.equal(groupOf(result, 'meal'), null);
  assert.equal(groupOf(result, 'correction').days, 90);
});

test('mixed and overridden boluses are left out', () => {
  assert.equal(
    detect([
      ...noonMeals(5),
      ...noonMeals(10, { carbs: 40, food: 4, correction: 1 }).slice(5),
      splitBolus(at(11, 12), {
        carbs: 40,
        food: 4,
        notes: `Standard Bolus ${INSULIN_OVERRIDE_NOTES[0]}`,
      }),
    ]),
    null,
  );
});

test('a bolus with another manual bolus within 3 hours is left out', () => {
  const snacks = Array.from({ length: 10 }, (_, index) =>
    bolus(at(index + 1, 13), { carbs: 15 }),
  );
  assert.equal(detect([...noonMeals(10), ...snacks]), null);
});

test('boluses without the pump split, pump settings or a sync are not judged', () => {
  const plain = Array.from({ length: 10 }, (_, index) =>
    bolus(at(index + 1, 12), { carbs: 40 }),
  );
  assert.equal(detect(plain), null);
  assert.equal(detect(noonMeals(10), { pumpSyncedAt: at(5, 0) }), null);
  assert.equal(detect(noonMeals(10), { settings: null }), null);
});

test('hourly shares give each hour its own share, null without readings', () => {
  const shares = hourlyShares(
    readings(at(20, 12), 115, (minute) => (minute < 60 ? 12 : 6)),
    GLUCOSE_STATES.high,
  );
  assert.equal(shares[12], 1);
  assert.equal(shares[13], 0);
  assert.equal(shares[14], null);
});
