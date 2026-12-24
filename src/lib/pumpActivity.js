import { PUMP_ACTIVITY } from '../config/insulin.js';

const MINUTE_MS = 60_000;

// When Sleep or Exercise was on, as { label, icon, start, end }, in ms.
export function activityPeriods(treatments) {
  return treatments.flatMap((treatment) => {
    const label = PUMP_ACTIVITY.labels[treatment.eventType];
    const start = Date.parse(treatment.created_at);
    const minutes = Number(treatment.duration);
    return label && Number.isFinite(start) && minutes > 0
      ? [
          {
            label,
            icon: PUMP_ACTIVITY.icons[treatment.eventType],
            start,
            end: start + minutes * MINUTE_MS,
          },
        ]
      : [];
  });
}

export const activityAt = (periods, time) =>
  periods.find(({ start, end }) => time >= start && time < end) ?? null;
