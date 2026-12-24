// Unit checks for the pump's recorded insulin on board, from synthetic records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  insulinOnBoardAt,
  insulinOnBoardRecords,
} from '../../src/lib/insulinOnBoard.js';

const at = (hour, minute = 0) => new Date(2026, 11, 16, hour, minute);
const records = insulinOnBoardRecords(
  [
    { created_at: at(9, 10).toISOString(), insulinOnBoard: 5.1 },
    { created_at: at(9).toISOString(), insulinOnBoard: 0.6 },
  ],
  [
    { created_at: at(9, 7).toISOString(), insulin: 5, insulinOnBoard: 5.4 },
    { created_at: at(9, 8).toISOString(), insulin: 1 },
  ],
);

test('records merge the regular and bolus values in time order', () => {
  assert.deepEqual(
    records.map(({ units }) => units),
    [0.6, 5.4, 5.1],
  );
});

test('a time shows the last value recorded by then, unchanged', () => {
  assert.equal(insulinOnBoardAt(records, at(9, 6).getTime()), 0.6);
  assert.equal(insulinOnBoardAt(records, at(9, 7).getTime()), 5.4);
  assert.equal(insulinOnBoardAt(records, at(9, 20).getTime()), 5.1);
});

test('a time with no recent record shows nothing', () => {
  assert.equal(insulinOnBoardAt(records, at(8, 59).getTime()), null);
  assert.equal(insulinOnBoardAt(records, at(9, 26).getTime()), null);
  assert.equal(insulinOnBoardAt([], at(9).getTime()), null);
});

test('zero holds for an hour, since the pump records it hourly', () => {
  const zero = [{ time: at(2).getTime(), units: 0 }];
  assert.equal(insulinOnBoardAt(zero, at(2, 55).getTime()), 0);
  assert.equal(insulinOnBoardAt(zero, at(3, 6).getTime()), null);
});
