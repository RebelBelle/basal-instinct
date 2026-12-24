import { INSULIN_ON_BOARD } from '../config/insulin.js';

const MINUTE_MS = 60_000;

// Not displayed: kept for the insulin on board pattern in PLAN.md section 9

// The pump's own insulin on board, oldest first, as { time, units }: its
// regular records plus the value it saved when each bolus finished, that bolus
// included.
export function insulinOnBoardRecords(records, treatments) {
  return [
    ...records.map((record) => ({
      time: Date.parse(record.created_at),
      units: record.insulinOnBoard,
    })),
    ...treatments
      .filter((treatment) => Number.isFinite(treatment.insulinOnBoard))
      .map((bolus) => ({
        time: Date.parse(bolus.created_at),
        units: bolus.insulinOnBoard,
      })),
  ].sort((a, b) => a.time - b.time);
}

// Units from the last record at or before `time` (ms), or null when it is
// too old to still apply.
export function insulinOnBoardAt(records, time) {
  const record = records.findLast((candidate) => candidate.time <= time);
  if (!record) return null;
  const { maxGapMinutes, maxZeroGapMinutes } = INSULIN_ON_BOARD;
  const maxGap = record.units === 0 ? maxZeroGapMinutes : maxGapMinutes;
  return time - record.time <= maxGap * MINUTE_MS ? record.units : null;
}
