// Unit checks for the changes marked on the glucose chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addChanges, pumpChanges } from '../../src/lib/pumpChanges.js';

const at = (hour, minute = 0) => new Date(2026, 11, 16, hour, minute);
const event = (eventType, time, reason = '') => ({
  eventType,
  created_at: time.toISOString(),
  reason,
});
const fill = (time, reason) => event('Site Change', time, reason);

test('fills close together are one cartridge change', () => {
  const changes = pumpChanges([
    fill(at(16, 27), 'Cannula Filled (0.5u primed)'),
    fill(at(16, 26), 'Tubing Filled (12u primed)'),
  ]);
  assert.deepEqual(changes, [
    {
      time: at(16, 26).getTime(),
      kind: 'cartridge',
      details: ['Tubing primed 12 u', 'Cannula filled 0.5 u'],
    },
  ]);
});

test('a cannula fill alone is an infusion site change', () => {
  const [change] = pumpChanges([fill(at(9), 'Cannula Filled')]);
  assert.equal(change.kind, 'site');
});

test('sensor starts are changes and stops are not', () => {
  const changes = pumpChanges([
    event('Sensor Stop', at(9)),
    event('Sensor Start', at(9, 2)),
  ]);
  assert.deepEqual(
    changes.map(({ kind, time }) => [kind, time]),
    [['sensor', at(9, 2).getTime()]],
  );
});

test('a settings change says what changed, and targets alone are left out', () => {
  const changes = pumpChanges(
    [],
    [
      {
        time: at(8),
        changes: { carbRatio: [{ seconds: 15 * 3600, from: 10, to: 8 }] },
      },
      {
        time: at(9),
        changes: { targetLow: [{ seconds: 0, from: 4, to: 5 }] },
      },
    ],
  );
  assert.equal(changes.length, 1);
  assert.match(changes[0].details[0], /^Carb Ratio .+: 10 → 8 g\/u$/);
});

test('a change joins the nearest reading, or gets its own point', () => {
  const points = [at(9), at(9, 5)].map((timestamp) => ({
    timestamp,
    value: 6,
  }));
  const near = { time: at(9, 4).getTime() };
  const gap = { time: at(9, 30).getTime() };
  const result = addChanges(points, [near, gap]);
  assert.deepEqual(result[1].changes, [near]);
  assert.equal(result.length, 3);
  assert.equal(result[2].value, undefined);
  assert.equal(points[1].changes, undefined);
});
