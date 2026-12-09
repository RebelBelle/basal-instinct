import assert from 'node:assert/strict';
import test from 'node:test';

import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
} from '../../src/config/insulin.js';
import {
  averageDailyInsulin,
  insulinTotals,
} from '../../src/lib/insulinTotals.js';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const end = new Date(2026, 10, 20, 20).getTime();

const basal = (time, minutes, rate) => ({
  created_at: new Date(time).toISOString(),
  duration: minutes,
  rate,
});
const bolus = (time, insulin, notes = 'Standard Bolus') => ({
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  created_at: new Date(time).toISOString(),
  insulin,
  notes,
});
const rounded = (totals) =>
  Object.fromEntries(
    Object.entries(totals).map(([key, units]) => [key, +units.toFixed(2)]),
  );
// One 24-hour stretch at 1 u/hr, in 5-minute entries ending `stretchEnd`.
const fullDay = (stretchEnd) =>
  Array.from({ length: 288 }, (_, index) =>
    basal(stretchEnd - DAY_MS + index * 5 * MINUTE_MS, 5, 1),
  );

test('insulinTotals splits basal, manual and Control-IQ boluses', () => {
  const start = end - 2 * 60 * MINUTE_MS;
  const totals = insulinTotals(
    [basal(start, 60, 1.2), basal(start + 60 * MINUTE_MS, 60, 0)],
    [
      bolus(start + 10 * MINUTE_MS, 4),
      bolus(start + 20 * MINUTE_MS, 0.5, INSULIN_AUTOMATIC_BOLUS_NOTE),
      bolus(start - MINUTE_MS, 9),
    ],
    start,
    end,
  );
  assert.equal(totals.basal.toFixed(2), '1.20');
  assert.equal(totals.manualBolus, 4);
  assert.equal(totals.automaticBolus, 0.5);
  assert.equal(totals.total.toFixed(2), '5.70');
  assert.equal(totals.basalCoverage, 1);
});

test('insulinTotals carries a rate over short gaps only', () => {
  const start = end - 60 * MINUTE_MS;
  // A 3-minute gap carries the rate on; a 20-minute gap is missing data.
  const totals = insulinTotals(
    [
      basal(start, 10, 6),
      basal(start + 13 * MINUTE_MS, 7, 6),
      basal(start + 40 * MINUTE_MS, 20, 6),
    ],
    [],
    start,
    end,
  );
  assert.equal(totals.basal.toFixed(2), '4.00');
  assert.equal(totals.basalCoverage.toFixed(3), '0.667');
});

test('averageDailyInsulin skips stretches with too little basal data', () => {
  const basals = [
    ...fullDay(end),
    // The stretch before has two hours of basal only: missing data.
    basal(end - DAY_MS - 2 * 60 * MINUTE_MS, 120, 1),
    ...fullDay(end - 2 * DAY_MS),
  ];
  const boluses = [
    bolus(end - 60 * MINUTE_MS, 10),
    bolus(end - DAY_MS - 60 * MINUTE_MS, 8),
    bolus(end - 2 * DAY_MS - 60 * MINUTE_MS, 6, INSULIN_AUTOMATIC_BOLUS_NOTE),
  ];
  const averages = averageDailyInsulin(basals, boluses, end, [1, 7]);
  assert.deepEqual(rounded(averages.get(1)), {
    basal: 24,
    manualBolus: 10,
    automaticBolus: 0,
    total: 34,
  });
  assert.deepEqual(rounded(averages.get(7)), {
    basal: 24,
    manualBolus: 5,
    automaticBolus: 3,
    total: 32,
  });
  assert.equal(averageDailyInsulin([], boluses, end, [7]).get(7), null);
});
