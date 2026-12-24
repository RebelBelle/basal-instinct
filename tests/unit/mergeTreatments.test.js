import assert from 'node:assert/strict';
import test from 'node:test';

import {
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../../src/config/insulin.js';
import {
  extendedBolusDeliveredAt,
  extendedBoluses,
  extendedNowBoluses,
  mergeTreatments,
  treatmentChartPoints,
} from '../../src/lib/mergeTreatments.js';

const MINUTE_MS = 60_000;
const start = Date.UTC(2026, 11, 13, 12);
const expectedEnd = start + 180 * MINUTE_MS;
const activeBolus = {
  bolusStartedAt: new Date(start - 2 * MINUTE_MS).toISOString(),
  created_at: new Date(start).toISOString(),
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  extendedNowAt: new Date(start).toISOString(),
  extendedNowDelivered: 6.119,
  extendedActive: true,
  extendedBolusId: 'bolus-12-00',
  extendedEnd: new Date(expectedEnd).toISOString(),
  extendedRequested: 3,
  extendedStart: new Date(start).toISOString(),
  insulin: 0,
  notes: INSULIN_EXTENDED_BOLUS_NOTE,
};

test('active extended bolus exposes estimated delivery at a chart time', () => {
  const [period] = extendedBoluses([activeBolus]);
  assert.equal(period.active, true);
  assert.equal(period.end, expectedEnd);
  assert.equal(period.bolusStart, start - 2 * MINUTE_MS);
  assert.equal(period.now, 6.119);
  assert.equal(extendedBolusDeliveredAt(period, start + 90 * MINUTE_MS), 1.5);
  assert.equal(extendedBolusDeliveredAt(period, expectedEnd + MINUTE_MS), 3);
});

test('upfront insulin keeps its delivery time separate from the bolus marker', () => {
  const [now] = extendedNowBoluses([activeBolus]);
  assert.equal(now.insulin, 6.119);
  assert.equal(now.timestamp, start);
  assert.equal(now.markerTime, start - 2 * MINUTE_MS);
});

test('a standard bolus shows when it was requested, not when it finished', () => {
  const bolus = {
    bolusStartedAt: new Date(start).toISOString(),
    created_at: new Date(start + 3 * MINUTE_MS).toISOString(),
    eventType: INSULIN_BOLUS_EVENT_TYPE,
    insulin: 4,
    notes: 'Standard Bolus',
  };
  const points = treatmentChartPoints([bolus], start, expectedEnd);
  assert.deepEqual(
    points
      .filter((point) => point.manualBolus !== null)
      .map(({ chartTime }) => chartTime),
    [start],
  );
});

test('upfront marker falls back to the delivery start when request time is absent', () => {
  const [now] = extendedNowBoluses([
    { ...activeBolus, bolusStartedAt: undefined },
  ]);
  assert.equal(now.markerTime, start);
});

test('active extended bolus appears only during its delivery interval', () => {
  const points = mergeTreatments(
    [
      { timestamp: new Date(start - MINUTE_MS) },
      { timestamp: new Date(start + 90 * MINUTE_MS) },
      { timestamp: new Date(expectedEnd + MINUTE_MS) },
    ],
    [activeBolus],
  );
  assert.equal(points[0].extendedBolus, null);
  assert.equal(points[1].extendedBolus.active, true);
  assert.equal(points[2].extendedBolus, null);
});

test('extended bolus details are available at the upfront marker', () => {
  const markerTime = start - 2 * MINUTE_MS;
  const [point] = treatmentChartPoints([activeBolus], markerTime, markerTime);
  assert.equal(point.extendedNowBolus, 6.119);
  assert.equal(point.extendedBolus.active, true);
  assert.equal(point.extendedBolus.start, start);
});

test('treatment timeline includes the expected end of an active bolus', () => {
  const points = treatmentChartPoints(
    [activeBolus],
    start - 3 * MINUTE_MS,
    expectedEnd + MINUTE_MS,
  );
  assert.ok(points.some((point) => point.chartTime === expectedEnd));
  assert.ok(
    points.some(
      (point) =>
        point.chartTime === start - 2 * MINUTE_MS &&
        point.extendedNowBolus === 6.119,
    ),
  );
});

test('completed treatment supersedes its active record', () => {
  const completed = {
    ...activeBolus,
    created_at: new Date(start + 60 * MINUTE_MS).toISOString(),
    extendedActive: false,
    extendedRequested: 3,
    extendedNowDelivered: 6.119,
    extendedNowAt: new Date(start).toISOString(),
    bolusStartedAt: new Date(start - 2 * MINUTE_MS).toISOString(),
    insulin: 1,
  };
  const [period] = extendedBoluses([activeBolus, completed]);
  assert.equal(extendedBoluses([activeBolus, completed]).length, 1);
  assert.equal(period.active, false);
  assert.equal(period.end, start + 60 * MINUTE_MS);
  assert.equal(period.insulin, 1);
  assert.equal(period.requested, 3);
});

test('repeated active records for the same pump bolus are deduplicated', () => {
  assert.equal(extendedBoluses([activeBolus, activeBolus]).length, 1);
});
