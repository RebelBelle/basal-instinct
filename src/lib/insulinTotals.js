import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_SUMMARY,
} from '../config/insulin.js';
import { isExtendedBolusPart } from './mergeTreatments.js';

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

const timeOf = (record) => Date.parse(record.created_at);

// Temp Basal entries as { start, end, rate }, times in ms, oldest first. A
// short gap before the next entry carries the rate on (INSULIN_SUMMARY).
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

// Insulin delivered after `start` up to `end` (ms), in units: basal from
// Temp Basal entries and boluses, with the number of manual and Control-IQ
// automatic boluses. An extended bolus counts once, though Nightscout holds
// its upfront and extended parts apart. `basalCoverage` is the share of the
// window that basal entries cover.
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
  for (const record of boluses) {
    const time = timeOf(record);
    if (record.eventType !== INSULIN_BOLUS_EVENT_TYPE) continue;
    if (!(time > start && time <= end)) continue;
    bolus += Number(record.insulin) || 0;
    if (isExtendedBolusPart(record)) continue;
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

// Today's insulin so far, from `start` (midnight) up to `end` (ms).
export function insulinTotals(tempBasals, boluses, start, end) {
  return insulinBetween(basalSegments(tempBasals), boluses, start, end);
}

// Average insulin per day over the `days` 24-hour stretches before `end`
// (ms), for each of `periods` (lists of days). Stretches with too little
// basal data are left out (INSULIN_SUMMARY). Null for a period with none.
export function averageDailyInsulin(tempBasals, boluses, end, periods) {
  const segments = basalSegments(tempBasals);
  const stretches = Array.from({ length: Math.max(...periods) }, (_, index) =>
    insulinBetween(
      segments,
      boluses,
      end - (index + 1) * DAY_MS,
      end - index * DAY_MS,
    ),
  );
  return new Map(
    periods.map((days) => {
      const counted = stretches
        .slice(0, days)
        .filter(
          (stretch) =>
            stretch.basalCoverage >= INSULIN_SUMMARY.minBasalCoverage,
        );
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
