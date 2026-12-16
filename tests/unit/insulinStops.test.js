// Unit checks for insulin stops read from tconnectsync pump events.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSULIN_STOP_EVENT_TYPES as TYPES } from '../../src/config/insulin.js';
import { insulinStopAt, insulinStops } from '../../src/lib/insulinStops.js';

const at = (hour, minute = 0) => new Date(2026, 11, 16, hour, minute);
const event = (eventType, time, reason = '') => ({
  eventType,
  created_at: time.toISOString(),
  reason,
});

test('a stop with fills during it reads as a cartridge change', () => {
  const [stop] = insulinStops([
    event(TYPES.suspension, at(14, 14), 'UserAborted'),
    event(TYPES.cartridge, at(14, 20), 'Cartridge Filled (180u filled)'),
    event(TYPES.note, at(14, 24), 'Tubing Filled (12u primed)'),
    event(TYPES.cannula, at(14, 30), 'Cannula Filled (0.3u primed)'),
    event(TYPES.resume, at(14, 31)),
  ]);
  assert.equal(stop.cause, 'cartridge');
  assert.equal(stop.end, at(14, 31).getTime());
  assert.deepEqual(stop.fills, [
    { kind: 'cartridge', units: 180 },
    { kind: 'tubing', units: 12 },
    { kind: 'cannula', units: 0.3 },
  ]);
});

test('an alarm stop names the alarm and stays open until a resume', () => {
  const stops = insulinStops([
    event(TYPES.alarm, at(9, 59), 'OcclusionAlarm'),
    event(TYPES.suspension, at(10), 'TerminatedByAlarm'),
  ]);
  assert.equal(stops[0].cause, 'alarm');
  assert.equal(stops[0].alarm, 'Occlusion');
  assert.equal(stops[0].end, null);
  assert.equal(insulinStopAt(stops, at(23).getTime()), stops[0]);
});

test('a plain stop has no cause and ends at the next resume', () => {
  const stops = insulinStops([
    event(TYPES.suspension, at(7), 'UserAborted'),
    event(TYPES.resume, at(7, 20)),
  ]);
  assert.equal(stops[0].cause, null);
  assert.equal(insulinStopAt(stops, at(7, 20).getTime()), null);
});
