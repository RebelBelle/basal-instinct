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

// Temp Basal entries as { start, end, rate } in ms, oldest first.
function basalSegments(tempBasals) {
  const sorted = tempBasals
    .filter((t) => Number.isFinite(timeOf(t)))
    .sort((a, b) => timeOf(a) - timeOf(b));
  return sorted.map((entry, index) => {
    const start = timeOf(entry);
    let end = start + (Number(entry.duration) || 0) * 60_000;
    const next = sorted[index + 1] && timeOf(sorted[index + 1]);
    if (next > end && next - end < INSULIN_SUMMARY.maxGapMs) end = next;
    return { start, end, rate: Number(entry.rate) || 0 };
  });
}

// Insulin delivered in (`start`, `end`], with bolus counts. An extended
// bolus counts once though Nightscout stores two parts.
function insulinBetween(segments, boluses, start, end) {
  let basal = 0;
  let covered = 0;
  for (const segment of segments) {
    const overlap = Math.min(segment.end, end) - Math.max(segment.start, start);
    if (overlap <= 0) continue;
    covered += overlap;
    basal += (segment.rate * overlap) / HOUR_MS;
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

export function insulinTotals(tempBasals, boluses, start, end) {
  return insulinBetween(basalSegments(tempBasals), boluses, start, end);
}

// The `days` 24-hour stretches before `end`, newest first, each with its
// insulin totals. `counted` stretches have enough basal data to average.
export function dailyStretches(tempBasals, boluses, end, days) {
  const segments = basalSegments(tempBasals);
  return Array.from({ length: days }, (_, index) => {
    const stretchEnd = end - index * DAY_MS;
    const stretch = insulinBetween(
      segments,
      boluses,
      stretchEnd - DAY_MS,
      stretchEnd,
    );
    return {
      ...stretch,
      start: stretchEnd - DAY_MS,
      end: stretchEnd,
      counted: stretch.basalCoverage >= INSULIN_SUMMARY.minBasalCoverage,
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
