// Unit checks for Sleep and Exercise periods read from pump records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityAt, activityPeriods } from '../../src/lib/pumpActivity.js';

const at = (hour) => new Date(2026, 11, 16, hour);

test('a sleep record covers its duration, and other records are ignored', () => {
  const periods = activityPeriods([
    { eventType: 'Sleep', created_at: at(22).toISOString(), duration: 480 },
    { eventType: 'Exercise', created_at: at(12).toISOString(), duration: 0 },
    { eventType: 'Note', created_at: at(9).toISOString(), duration: 30 },
  ]);
  assert.equal(periods.length, 1);
  assert.equal(activityAt(periods, at(23).getTime()).label, 'Sleep Activity');
  assert.equal(activityAt(periods, at(21).getTime()), null);
});

test('a running mode ends when scheduled, or is still on', () => {
  const running = (eventType, extra) => ({
    eventType,
    created_at: at(23).toISOString(),
    duration: 60,
    reason: `${eventType} - Not Ended`,
    ...extra,
  });
  const [sleep, exercise] = activityPeriods([
    running('Sleep', { scheduledEnd: at(32).toISOString() }),
    running('Exercise'),
  ]);
  assert.equal(sleep.end, at(32).getTime());
  assert.equal(sleep.ongoing, undefined);
  assert.equal(exercise.ongoing, true);
});
