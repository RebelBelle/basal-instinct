import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeHistory } from '../../src/lib/glucoseAnalytics.js';

const READING_INTERVAL_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function historyReadings(start, days, omit = () => false, valueFor = () => 7) {
  const readings = [];
  const end = new Date(start.getTime() + days * DAY_MS);
  for (
    let time = start.getTime() + READING_INTERVAL_MS;
    time < end.getTime();
    time += READING_INTERVAL_MS
  ) {
    const timestamp = new Date(time);
    if (omit(timestamp)) continue;
    readings.push({ timestamp, value: valueFor(timestamp) });
  }
  return { readings, end };
}

test('history day-part splits average equally across adequately covered days', () => {
  const start = new Date(2026, 0, 1);
  const { readings, end } = historyReadings(
    start,
    2,
    (timestamp) =>
      timestamp.getDate() === 2 &&
      timestamp.getHours() === 23 &&
      timestamp.getMinutes() >= 10,
    (timestamp) =>
      timestamp.getDate() === 1 || timestamp.getHours() < 17 ? 7 : 12,
  );
  const summary = summarizeHistory(readings, end, 2, start);
  const evening = summary.dayParts.find(({ id }) => id === 'evening');

  assert.equal(summary.end - summary.start, 2 * 24 * 60 * 60 * 1000);
  assert.equal(evening.inRange, 0.5);
  assert.equal(evening.above, 0.5);
  assert.equal(evening.status, 'available');
  assert.equal(summary.dayParts.find(({ id }) => id === 'morning').inRange, 1);
});

test('history day parts without enough sensor coverage stay empty', () => {
  const start = new Date(2026, 0, 1);
  const { readings, end } = historyReadings(
    start,
    1,
    (timestamp) => timestamp.getHours() >= 17 && timestamp.getMinutes() >= 10,
  );
  const summary = summarizeHistory(readings, end, 1, start);
  const evening = summary.dayParts.find(({ id }) => id === 'evening');

  assert.equal(evening.status, 'empty');
  assert.equal(evening.inRange, null);
  assert.equal(evening.above, null);
});
