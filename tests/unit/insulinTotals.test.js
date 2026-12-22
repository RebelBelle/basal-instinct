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

// The pump's records every 10 minutes from `from` to `to`, running at `rate`
// u/hr, with its total since midnight.
const pumpRecords = (from, to, rate = 1) => {
  const records = [];
  for (let time = from; time <= to; time += 10 * MINUTE_MS)
    records.push({
      created_at: new Date(time).toISOString(),
      dailyTotalBasal:
        ((time - new Date(time).setHours(0, 0, 0, 0)) / 3_600_000) * rate,
    });
  return records;
};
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
test('insulinTotals splits basal and bolus and counts each bolus type', () => {
  const start = end - 2 * 60 * MINUTE_MS;
  const totals = insulinTotals(
    pumpRecords(start, end, 0.6),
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

test('basal so far today is the pump’s own latest total', () => {
  const midnight = new Date(end).setHours(0, 0, 0, 0);
  const { basal } = insulinTotals(
    pumpRecords(midnight - 5 * 60 * MINUTE_MS - 2 * MINUTE_MS, end),
    [],
    midnight,
    end,
  );
  assert.equal(basal.toFixed(2), '19.97');
});

test('a gap in the day keeps its basal but not its coverage', () => {
  const start = new Date(end).setHours(0, 0, 0, 0);
  const gapStart = start + 4 * 60 * MINUTE_MS;
  const totals = insulinTotals(
    [
      ...pumpRecords(start, gapStart),
      ...pumpRecords(gapStart + 6 * 60 * MINUTE_MS, end),
    ],
    [],
    start,
    end,
  );
  assert.equal(totals.basal.toFixed(2), '20.00');
  assert.equal(totals.basalCoverage.toFixed(2), '0.70');
});

test('a day missing before today adds nothing to today', () => {
  const midnight = new Date(end).setHours(0, 0, 0, 0);
  const { basal } = insulinTotals(
    [
      ...pumpRecords(
        midnight - 40 * 60 * MINUTE_MS,
        midnight - (2 * DAY_MS) / 2,
      ),
      ...pumpRecords(midnight + 9 * 60 * MINUTE_MS, end),
    ],
    [],
    midnight,
    end,
  );
  assert.equal(basal.toFixed(2), '20.00');
});

test('records that overlap after the pump clock is set back count once', () => {
  const start = new Date(2026, 10, 1, 6).getTime();
  const record = (minute, total) => ({
    created_at: new Date(start + minute * MINUTE_MS).toISOString(),
    dailyTotalBasal: total,
  });
  // 7:00 to 8:00 happened twice on the pump's clock
  const totals = insulinTotals(
    [
      record(0, 6),
      record(60, 7),
      record(90, 7.5),
      record(120, 8),
      record(65, 8.1),
      record(95, 8.6),
      record(125, 9.1),
    ],
    [],
    start,
    start + 130 * MINUTE_MS,
  );
  assert.equal(totals.basal.toFixed(2), '3.10');
});

test('averageDailyInsulin skips stretches with too little pump data', () => {
  const records = [
    ...pumpRecords(end - DAY_MS, end),
    // The stretch before has two hours of records only: missing data.
    ...pumpRecords(end - DAY_MS - 2 * 60 * MINUTE_MS, end - DAY_MS - MINUTE_MS),
    ...pumpRecords(end - 3 * DAY_MS, end - 2 * DAY_MS),
    // Records without any bolus: the boluses are missing.
    ...pumpRecords(end - 4 * DAY_MS, end - 3 * DAY_MS - MINUTE_MS),
  ];
  const boluses = [
    bolus(end - 60 * MINUTE_MS, 10),
    bolus(end - DAY_MS - 60 * MINUTE_MS, 8),
    bolus(end - 2 * DAY_MS - 60 * MINUTE_MS, 6, INSULIN_AUTOMATIC_BOLUS_NOTE),
  ];
  const averages = averageDailyInsulin(
    dailyStretches(records, boluses, end, 7),
    [1, 7],
  );
  // The 10 minutes between the last record of a day and midnight aren't recorded
  assert.deepEqual(rounded(averages.get(1)), {
    basal: 23.83,
    bolus: 10,
    total: 33.83,
    manualBoluses: 1,
    automaticBoluses: 0,
  });
  assert.deepEqual(rounded(averages.get(7)), {
    basal: 23.83,
    bolus: 8,
    total: 31.83,
    manualBoluses: 0.5,
    automaticBoluses: 0.5,
  });
  assert.equal(
    averageDailyInsulin(dailyStretches([], boluses, end, 7), [7]).get(7),
    null,
  );
});
