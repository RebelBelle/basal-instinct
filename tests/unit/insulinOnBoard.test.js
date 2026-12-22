// Unit checks for insulin on board from synthetic pump records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../../src/config/insulin.js';
import {
  insulinDoses,
  insulinOnBoardAt,
  pumpDataEnd,
} from '../../src/lib/insulinOnBoard.js';

const HOURS = 5;
const at = (hour, minute = 0) => new Date(2026, 11, 16, hour, minute);
const bolus = (time, insulin, extra = {}) => ({
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  created_at: time.toISOString(),
  insulin,
  ...extra,
});
const basal = (time, duration, rate, profileBasalRate) => ({
  eventType: INSULIN_BASAL_EVENT_TYPE,
  created_at: time.toISOString(),
  duration,
  rate,
  profileBasalRate,
});
const onBoard = (treatments, time) =>
  insulinOnBoardAt(insulinDoses(treatments), time.getTime(), HOURS);
const near = (actual, expected, tolerance = 0.02) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not near ${expected}`,
  );

test('a bolus is all on board at first, falls steadily, and ends at zero', () => {
  const doses = [bolus(at(8), 4)];
  near(onBoard(doses, at(8)), 4);
  const hourly = [8, 9, 10, 11, 12, 13].map((hour) => onBoard(doses, at(hour)));
  assert.ok(hourly.every((units, i) => i === 0 || units < hourly[i - 1]));
  assert.equal(hourly.at(-1), 0);
  assert.equal(onBoard(doses, at(7)), 0);
});

test('basal counts only by how far it runs from the profile rate', () => {
  const meal = bolus(at(8), 3);
  const alone = onBoard([meal], at(9));
  near(onBoard([meal, basal(at(8), 60, 1, 1)], at(9)), alone);
  assert.ok(onBoard([meal, basal(at(8), 60, 2, 1)], at(9)) > alone + 0.7);
  assert.ok(onBoard([meal, basal(at(8), 60, 0, 1)], at(9)) < alone - 0.7);
});

test('a pause with nothing else on board reads zero, not less', () => {
  assert.equal(onBoard([basal(at(8), 60, 0, 1)], at(9)), 0);
});

test('an extended bolus counts only what has been delivered', () => {
  const active = bolus(at(8), 0, {
    notes: INSULIN_EXTENDED_BOLUS_NOTE,
    extendedActive: true,
    extendedBolusId: '1',
    extendedStart: at(8).toISOString(),
    extendedEnd: at(10).toISOString(),
    extendedRequested: 4,
    extendedNowAt: at(8).toISOString(),
    extendedNowDelivered: 2,
  });
  near(onBoard([active], at(8)), 2);
  const halfway = onBoard([active], at(9));
  assert.ok(halfway > 2 && halfway < 4);
});

test('pump data ends at the newest basal or bolus start up to now', () => {
  const records = [
    bolus(at(8), 1),
    basal(at(9), 600, 1, 1),
    bolus(at(12), 1),
    { eventType: 'Note', created_at: at(10).toISOString() },
  ];
  assert.equal(pumpDataEnd(records, at(11).getTime()), at(9).getTime());
  assert.equal(pumpDataEnd([], at(11).getTime()), null);
});
