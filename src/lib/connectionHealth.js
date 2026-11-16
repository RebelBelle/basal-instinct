import { formatAgeMinutes } from './dateFormatters.js';

const MINUTE_MS = 60_000;

function formatDuration(minutes) {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr`;
}

/**
 * Summarizes one data connection for the Account Menu.
 * States: off (not connected), failing (last refresh errored),
 * stale (no new data within `staleAfterMinutes`), ok.
 */
export function connectionHealth({
  connected,
  error,
  lastDataAt,
  now,
  staleAfterMinutes,
}) {
  if (!connected) return { state: 'off', label: 'Not connected' };
  if (error) return { state: 'failing', label: error };
  if (!lastDataAt) return { state: 'stale', label: 'No recent data' };

  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - lastDataAt.getTime()) / MINUTE_MS),
  );
  if (minutes > staleAfterMinutes)
    return {
      state: 'stale',
      label: `No new data for ${formatDuration(minutes)}`,
    };
  return {
    state: 'ok',
    label:
      minutes < 1 ? 'Updated just now' : `Updated ${formatAgeMinutes(minutes)}`,
  };
}

export const needsAttention = (health) =>
  health?.state === 'failing' || health?.state === 'stale';

/** Time of the newest pump event, using each entry's end for durations. */
export function latestTreatmentTime(treatments, now) {
  const latest = Math.max(
    ...treatments.map((treatment) => {
      const start = new Date(treatment.created_at).getTime();
      const duration = Number(treatment.duration) * MINUTE_MS;
      return start + (Number.isFinite(duration) ? duration : 0);
    }),
  );
  return Number.isFinite(latest)
    ? new Date(Math.min(latest, now.getTime()))
    : null;
}
