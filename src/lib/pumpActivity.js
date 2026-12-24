import { PUMP_ACTIVITY } from '../config/insulin.js';

const MINUTE_MS = 60_000;

// A running mode's `duration` only reaches the last sync. It ends when
// scheduled (`scheduledEnd`), or is still on.
function activityEnd(treatment, start) {
  if (!String(treatment.reason).endsWith(PUMP_ACTIVITY.runningSuffix)) {
    const minutes = Number(treatment.duration);
    return minutes > 0 ? { end: start + minutes * MINUTE_MS } : null;
  }
  const scheduled = Date.parse(treatment.scheduledEnd);
  return scheduled > start
    ? { end: scheduled }
    : { end: Infinity, ongoing: true };
}

// When Sleep or Exercise was on, as { label, icon, start, end }, in ms, with
// `ongoing` when no end is known.
export function activityPeriods(treatments) {
  return treatments.flatMap((treatment) => {
    const label = PUMP_ACTIVITY.labels[treatment.eventType];
    const start = Date.parse(treatment.created_at);
    if (!label || !Number.isFinite(start)) return [];
    const end = activityEnd(treatment, start);
    const icon = PUMP_ACTIVITY.icons[treatment.eventType];
    return end ? [{ label, icon, start, ...end }] : [];
  });
}

export const activityAt = (periods, time) =>
  periods.find(({ start, end }) => time >= start && time < end) ?? null;
