/**
 * Approximates remaining insulin from a single bolus using exponential decay.
 * Returns IOB (units) remaining at `atTime`.
 */
function iobFromBolus(bolusUnits, bolusTime, atTime, diaMinutes) {
  const minutesElapsed = (atTime - bolusTime) / 60000;
  if (minutesElapsed < 0 || minutesElapsed >= diaMinutes) return 0;

  const tau = diaMinutes / 2; // decay time constant, standard approximation
  const decayFraction = Math.exp(-minutesElapsed / tau);
  return bolusUnits * decayFraction;
}

/**
 * Splits a dose delivered from `start` to `end` (ms) into equal doses about
 * `stepMinutes` apart, each counted when its slice finishes.
 */
export function spreadDose({ insulin, start, end }, stepMinutes) {
  const count = Math.max(1, Math.round((end - start) / (stepMinutes * 60000)));
  return Array.from({ length: count }, (_, i) => ({
    insulin: insulin / count,
    timestamp: start + ((i + 1) * (end - start)) / count,
  }));
}

/**
 * Computes total IOB at a single point in time from an array of boluses.
 * boluses: [{ insulin: number, timestamp: number (ms) }]
 */
export function calculateIOB(atTime, boluses, diaHours) {
  const diaMinutes = diaHours * 60;
  const cutoff = atTime - diaMinutes * 60000;

  return boluses
    .filter((b) => b.timestamp > cutoff && b.timestamp <= atTime)
    .reduce(
      (sum, b) =>
        sum + iobFromBolus(b.insulin, b.timestamp, atTime, diaMinutes),
      0,
    );
}
