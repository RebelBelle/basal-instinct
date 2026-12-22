import {
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_DOSE_STEP_MINUTES,
  INSULIN_ON_BOARD,
} from '../config/insulin.js';
import {
  extendedBoluses,
  extendedNowBoluses,
  isExtendedBolusPart,
  isExtendedNowBolus,
} from './mergeTreatments.js';

const MINUTE_MS = 60_000;
const timeOf = (treatment) => Date.parse(treatment.created_at);

// Share of a dose still active after `minutes`, on the exponential insulin
// curve Loop and OpenAPS use.
function activeShare(minutes, durationMinutes) {
  if (minutes < 0 || minutes >= durationMinutes) return 0;
  // The curve needs its peak in the first half of the duration
  const peak = Math.min(INSULIN_ON_BOARD.peakMinutes, durationMinutes / 3);
  const tau =
    (peak * (1 - peak / durationMinutes)) / (1 - (2 * peak) / durationMinutes);
  const a = (2 * tau) / durationMinutes;
  const scale = 1 / (1 - a + (1 + a) * Math.exp(-durationMinutes / tau));
  return (
    1 -
    scale *
      (1 - a) *
      ((minutes ** 2 / (tau * durationMinutes * (1 - a)) - minutes / tau - 1) *
        Math.exp(-minutes / tau) +
        1)
  );
}

// Splits a dose delivered from `start` to `end` (ms) into equal doses, each
// counted when its slice finishes.
function spreadDose({ insulin, start, end }) {
  const count = Math.max(
    1,
    Math.round((end - start) / (INSULIN_DOSE_STEP_MINUTES * MINUTE_MS)),
  );
  return Array.from({ length: count }, (_, i) => ({
    insulin: insulin / count,
    timestamp: start + ((i + 1) * (end - start)) / count,
  }));
}

// Every dose that counts toward insulin on board, as { insulin, timestamp }.
// As on the pump, basal counts only by how far it ran above or below the
// profile rate, so a pause is a negative dose. Entries without
// `profileBasalRate` (unpatched tconnectsync) are left out.
export function insulinDoses(treatments) {
  const boluses = treatments
    .filter(
      (t) =>
        t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
        t.insulin &&
        !(isExtendedBolusPart(t) && t.extendedStart) &&
        !isExtendedNowBolus(t),
    )
    .map((t) => ({ insulin: Number(t.insulin), timestamp: timeOf(t) }));
  const extendedNow = extendedNowBoluses(treatments).map(
    ({ insulin, timestamp }) => ({ insulin, timestamp }),
  );
  const extended = extendedBoluses(treatments)
    .filter((bolus) => bolus.start !== null)
    .flatMap(spreadDose);
  const basal = treatments
    .filter(
      (t) =>
        t.eventType === INSULIN_BASAL_EVENT_TYPE &&
        t.duration > 0 &&
        t.profileBasalRate > 0,
    )
    .flatMap((t) =>
      spreadDose({
        insulin: ((t.rate - t.profileBasalRate) * t.duration) / 60,
        start: timeOf(t),
        end: timeOf(t) + t.duration * MINUTE_MS,
      }),
    );
  return [...boluses, ...extendedNow, ...extended, ...basal];
}

// Units still active at `time` (ms). Never below zero, as on the pump.
export function insulinOnBoardAt(doses, time, durationHours) {
  const units = doses.reduce(
    (sum, { insulin, timestamp }) =>
      sum +
      insulin * activeShare((time - timestamp) / MINUTE_MS, durationHours * 60),
    0,
  );
  return Math.max(0, units);
}

// Time (ms) of the newest basal or bolus record, or null. Uses starts, since
// the newest basal entry's end is a guess until the next one arrives.
export function pumpDataEnd(treatments, now) {
  const times = treatments
    .filter((t) =>
      [INSULIN_BASAL_EVENT_TYPE, INSULIN_BOLUS_EVENT_TYPE].includes(
        t.eventType,
      ),
    )
    .map(timeOf)
    .filter((time) => time <= now);
  return times.length ? Math.max(...times) : null;
}
