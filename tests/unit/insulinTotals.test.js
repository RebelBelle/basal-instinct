import assert from 'node:assert/strict';
import test from 'node:test';

import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../../src/config/insulin.js';
import {
  averageDailyInsulin,
  dailyStretches,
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

test('insulinTotals splits basal and bolus and counts each bolus type', () => {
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
  assert.equal(totals.bolus, 4.5);
  assert.equal(totals.total.toFixed(2), '5.70');
  assert.equal(totals.manualBoluses, 1);
  assert.equal(totals.automaticBoluses, 1);
  assert.equal(totals.basalCoverage, 1);
});

test('insulinTotals counts an extended bolus once', () => {
  const start = end - 2 * 60 * MINUTE_MS;
  const extendedPart = {
    ...bolus(end - 10 * MINUTE_MS, 2, INSULIN_EXTENDED_BOLUS_NOTE),
    extendedStart: new Date(start + 30 * MINUTE_MS).toISOString(),
  };
  const totals = insulinTotals(
    [],
    [
      bolus(start + 30 * MINUTE_MS, 3, INSULIN_EXTENDED_BOLUS_NOTE),
      extendedPart,
    ],
    start,
    end,
  );
  assert.equal(totals.bolus, 5);
  assert.equal(totals.manualBoluses, 1);
});

test('insulinTotals counts only the elapsed share of an active extended bolus', () => {
  const start = end - 3 * 60 * MINUTE_MS;
  const active = {
    ...bolus(start, 0, INSULIN_EXTENDED_BOLUS_NOTE),
    bolusStartedAt: new Date(start - MINUTE_MS).toISOString(),
    extendedActive: true,
    extendedBolusId: 'bolus-12-00',
    extendedEnd: new Date(start + 180 * MINUTE_MS).toISOString(),
    extendedNowAt: new Date(start + 1).toISOString(),
    extendedNowDelivered: 6.119,
    extendedRequested: 3,
    extendedStart: new Date(start).toISOString(),
  };
  assert.equal(
    insulinTotals([], [active], start, start + 60 * MINUTE_MS).bolus,
    7.119,
  );
  const completed = {
    ...active,
    created_at: new Date(start + 180 * MINUTE_MS).toISOString(),
    extendedActive: false,
    insulin: 2.5,
  };
  assert.equal(
    insulinTotals([], [active, completed], start, start + 180 * MINUTE_MS)
      .bolus,
    8.619,
  );
});

test('completed extended bolus is split across reporting intervals', () => {
  const midnight = Date.UTC(2026, 11, 14);
  const extendedStart = midnight - 30 * MINUTE_MS;
  const extendedEnd = midnight + 30 * MINUTE_MS;
  const completed = {
    ...bolus(extendedEnd, 6, INSULIN_EXTENDED_BOLUS_NOTE),
    bolusStartedAt: new Date(extendedStart - 120 * MINUTE_MS).toISOString(),
    extendedActive: false,
    extendedBolusId: 'cross-midnight',
    extendedNowAt: new Date(extendedStart - 120 * MINUTE_MS).toISOString(),
    extendedNowDelivered: 1,
    extendedRequested: 6,
    extendedStart: new Date(extendedStart).toISOString(),
  };

  assert.equal(
    insulinTotals([], [completed], extendedStart, midnight).bolus,
    3,
  );
  assert.equal(insulinTotals([], [completed], midnight, extendedEnd).bolus, 3);
});

test('completed extended bolus without a known start counts at completion', () => {
  const completedAt = end - 10 * MINUTE_MS;
  const completed = {
    ...bolus(completedAt, 2, INSULIN_EXTENDED_BOLUS_NOTE),
    extendedStart: null,
  };

  assert.equal(
    insulinTotals([], [completed], completedAt - MINUTE_MS, completedAt).bolus,
    2,
  );
  assert.equal(
    insulinTotals(
      [],
      [completed],
      completedAt - 2 * MINUTE_MS,
      completedAt - MINUTE_MS,
    ).bolus,
    0,
  );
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
  const averages = averageDailyInsulin(
    dailyStretches(basals, boluses, end, 7),
    [1, 7],
  );
  assert.deepEqual(rounded(averages.get(1)), {
    basal: 24,
    bolus: 10,
    total: 34,
    manualBoluses: 1,
    automaticBoluses: 0,
  });
  assert.deepEqual(rounded(averages.get(7)), {
    basal: 24,
    bolus: 8,
    total: 32,
    manualBoluses: 0.5,
    automaticBoluses: 0.5,
  });
  assert.equal(
    averageDailyInsulin(dailyStretches([], boluses, end, 7), [7]).get(7),
    null,
  );
});
