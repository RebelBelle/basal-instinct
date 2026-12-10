import { INSULIN_BASAL_EVENT_TYPE, TEMP_BASAL } from '../config/insulin.js';
import { profileStoreAt, scheduledBasalRate } from './nightscoutProfile.js';

const startOf = (entry) => new Date(entry.created_at).getTime();

const toPercent = (rate, scheduled) => {
  const step = TEMP_BASAL.percentStep;
  return Math.round((rate / scheduled) * (100 / step)) * step;
};

// Exact: the patched tconnectsync uploads the user-set Temp Rate and the
// Personal Profile rate with each entry (see "Run Nightscout locally" in AGENTS.md).
function exactPercent(entries) {
  const entry = entries.find(
    (candidate) =>
      Number(candidate.tempRate) > 0 && Number(candidate.profileBasalRate) > 0,
  );
  return entry
    ? toPercent(Number(entry.tempRate), Number(entry.profileBasalRate))
    : null;
}

// Estimate for entries uploaded without those fields.
function estimatePercent(entries, profiles) {
  const counts = new Map();
  for (const entry of entries) {
    const rate = Number(entry.rate);
    if (!Number.isFinite(rate)) continue;
    const key = rate.toFixed(2);
    const current = counts.get(key) ?? { rate, count: 0, time: startOf(entry) };
    counts.set(key, { ...current, count: current.count + 1 });
  }
  const mostFrequent = [...counts.values()].sort(
    (a, b) => b.count - a.count || a.rate - b.rate,
  )[0];
  if (!mostFrequent || mostFrequent.count < TEMP_BASAL.minRepeatedRates)
    return null;

  const scheduled = scheduledBasalRate(
    profileStoreAt(profiles, mostFrequent.time),
    mostFrequent.time,
  );
  if (!scheduled) return null;
  return toPercent(mostFrequent.rate, scheduled);
}

/**
 * Groups consecutive tconnectsync "Temp Basal" entries that were delivered
 * under a user-set Temp Rate into periods with a start, end and estimated %.
 */
export function tempBasalPeriods(treatments, profiles) {
  const basals = treatments
    .filter(
      (t) =>
        t.eventType === INSULIN_BASAL_EVENT_TYPE && Number.isFinite(startOf(t)),
    )
    .sort((a, b) => startOf(a) - startOf(b));

  const groups = [];
  let current = null;
  for (const entry of basals) {
    if (!TEMP_BASAL.reasons.includes(entry.reason)) {
      current = null;
      continue;
    }
    const start = startOf(entry);
    const duration = Number(entry.duration) * 60000;
    const end = start + (Number.isFinite(duration) ? duration : 0);
    if (current && start - current.end <= TEMP_BASAL.maxGapMs) {
      current.end = Math.max(current.end, end);
      current.entries.push(entry);
    } else {
      current = { start, end, entries: [entry] };
      groups.push(current);
    }
  }

  return groups.map(({ start, end, entries }) => {
    const exact = exactPercent(entries);
    return exact === null
      ? {
          start,
          end,
          percent: estimatePercent(entries, profiles),
          estimated: true,
        }
      : { start, end, percent: exact, estimated: false };
  });
}

export const tempBasalAt = (periods, time) =>
  periods.find((period) => time >= period.start && time <= period.end) ?? null;
