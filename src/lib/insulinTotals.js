import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_SUMMARY,
} from '../config/insulin.js';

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
// Temp Basal entries, manual boluses and Control-IQ automatic boluses.
// `basalCoverage` is the share of the window that basal entries cover.
function insulinBetween(segments, boluses, start, end) {
  let basal = 0;
  let covered = 0;
  for (const segment of segments) {
    const overlap = Math.min(segment.end, end) - Math.max(segment.start, start);
    if (overlap <= 0) continue;
    covered += overlap;
    basal += (segment.rate * overlap) / HOUR_MS;
  }
  let manualBolus = 0;
  let automaticBolus = 0;
  for (const bolus of boluses) {
    const time = timeOf(bolus);
    if (bolus.eventType !== INSULIN_BOLUS_EVENT_TYPE) continue;
    if (!(time > start && time <= end)) continue;
    const insulin = Number(bolus.insulin) || 0;
    if (bolus.notes === INSULIN_AUTOMATIC_BOLUS_NOTE) automaticBolus += insulin;
    else manualBolus += insulin;
  }
  return {
    basal,
    manualBolus,
    automaticBolus,
    total: basal + manualBolus + automaticBolus,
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
          manualBolus: average('manualBolus'),
          automaticBolus: average('automaticBolus'),
          total: average('total'),
        },
      ];
    }),
  );
}
