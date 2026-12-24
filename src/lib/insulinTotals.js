import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_SUMMARY,
} from '../config/insulin.js';
import {
  extendedNowBoluses,
  isExtendedBolusPart,
  isExtendedNowBolus,
} from './mergeTreatments.js';

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

const timeOf = (record) => Date.parse(record.created_at);

// The basal units added by each pump record, oldest first, as { start, end,
// units } in ms. The pump's total restarts at midnight. When its clock is set
// back, records overlap, so only a new high for the day adds units.
function basalSteps(pumpStatus) {
  const records = pumpStatus
    .filter((record) => Number.isFinite(record.dailyTotalBasal))
    .map((record) => ({ time: timeOf(record), total: record.dailyTotalBasal }))
    .sort((a, b) => a.time - b.time);
  let high = 0;
  return records.map(({ time, total }, index) => {
    const midnight = new Date(time).setHours(0, 0, 0, 0);
    const previous = records[index - 1]?.time ?? -Infinity;
    if (previous < midnight) high = 0;
    const units = Math.max(0, total - high);
    high = Math.max(high, total);
    return { start: Math.max(previous, midnight), end: time, units };
  });
}

// Insulin delivered in (`start`, `end`], with bolus counts. An extended
// bolus counts once though Nightscout stores two parts.
function insulinBetween(steps, boluses, start, end) {
  let basal = 0;
  let covered = 0;
  for (const step of steps) {
    if (step.end <= start || step.start >= end) continue;
    const known = step.end - step.start <= INSULIN_SUMMARY.maxGapMs;
    // Units from a long gap that began before `start` can't be split
    if (step.end <= end && (known || step.start >= start)) basal += step.units;
    if (!known) continue;
    covered += Math.min(step.end, end) - Math.max(step.start, start);
  }
  let bolus = 0;
  let manualBoluses = 0;
  let automaticBoluses = 0;
  const completedExtendedIds = new Set(
    boluses
      .filter(
        (record) =>
          record.eventType === INSULIN_BOLUS_EVENT_TYPE &&
          isExtendedBolusPart(record) &&
          !record.extendedActive,
      )
      .map((record) => record.extendedBolusId)
      .filter(Boolean),
  );
  const countedActiveIds = new Set();
  for (const nowBolus of extendedNowBoluses(boluses)) {
    if (nowBolus.timestamp > start && nowBolus.timestamp <= end) {
      bolus += nowBolus.insulin;
      manualBoluses += 1;
    }
  }
  for (const record of boluses) {
    const time = timeOf(record);
    if (record.eventType !== INSULIN_BOLUS_EVENT_TYPE) continue;
    if (isExtendedNowBolus(record)) continue;
    if (record.extendedActive) {
      if (
        completedExtendedIds.has(record.extendedBolusId) ||
        (record.extendedBolusId && countedActiveIds.has(record.extendedBolusId))
      )
        continue;
      if (record.extendedBolusId) countedActiveIds.add(record.extendedBolusId);
      const extendedStart = Date.parse(record.extendedStart);
      const extendedEnd = Date.parse(record.extendedEnd);
      const overlap =
        Math.min(end, extendedEnd) - Math.max(start, extendedStart);
      const requested = Number(record.extendedRequested);
      if (
        overlap > 0 &&
        extendedEnd > extendedStart &&
        Number.isFinite(requested)
      ) {
        bolus += (requested * overlap) / (extendedEnd - extendedStart);
      }
      continue;
    }
    if (isExtendedBolusPart(record)) {
      const extendedStart = Date.parse(record.extendedStart);
      const extendedEnd = time;
      const delivered = Number(record.insulin) || 0;
      if (Number.isFinite(extendedStart) && extendedEnd > extendedStart) {
        const overlap =
          Math.min(end, extendedEnd) - Math.max(start, extendedStart);
        if (overlap > 0) {
          bolus += (delivered * overlap) / (extendedEnd - extendedStart);
        }
      } else if (time > start && time <= end) {
        bolus += delivered;
      }
      continue;
    }
    if (!(time > start && time <= end)) continue;
    bolus += Number(record.insulin) || 0;
    if (record.notes === INSULIN_AUTOMATIC_BOLUS_NOTE) automaticBoluses += 1;
    else manualBoluses += 1;
  }
  return {
    basal,
    bolus,
    total: basal + bolus,
    manualBoluses,
    automaticBoluses,
    basalCoverage: covered / (end - start),
  };
}

export function insulinTotals(pumpStatus, boluses, start, end) {
  return insulinBetween(basalSteps(pumpStatus), boluses, start, end);
}

// The `days` 24-hour stretches before `end`, newest first, each with its
// insulin totals. `counted` stretches have enough basal data to average, and
// at least one bolus: with none, the boluses are missing, not zero.
export function dailyStretches(pumpStatus, boluses, end, days) {
  const steps = basalSteps(pumpStatus);
  const bolusTimes = boluses.map(timeOf);
  return Array.from({ length: days }, (_, index) => {
    const stretchEnd = end - index * DAY_MS;
    const stretch = insulinBetween(
      steps,
      boluses,
      stretchEnd - DAY_MS,
      stretchEnd,
    );
    const start = stretchEnd - DAY_MS;
    return {
      ...stretch,
      start,
      end: stretchEnd,
      counted:
        stretch.basalCoverage >= INSULIN_SUMMARY.minBasalCoverage &&
        bolusTimes.some((time) => time > start && time <= stretchEnd),
    };
  });
}

// Average per day for each period in `periods` (days), from the counted
// `stretches` of `dailyStretches`. Null for a period with none.
export function averageDailyInsulin(stretches, periods) {
  return new Map(
    periods.map((days) => {
      const counted = stretches
        .slice(0, days)
        .filter((stretch) => stretch.counted);
      if (!counted.length) return [days, null];
      const average = (key) =>
        counted.reduce((sum, stretch) => sum + stretch[key], 0) /
        counted.length;
      return [
        days,
        {
          basal: average('basal'),
          bolus: average('bolus'),
          total: average('total'),
          manualBoluses: average('manualBoluses'),
          automaticBoluses: average('automaticBoluses'),
        },
      ];
    }),
  );
}
