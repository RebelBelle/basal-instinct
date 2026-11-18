// Dexcom Share covers its own window (the last 24 hours) and Nightscout
// fills in only what came before the oldest Share reading, so the two
// sources never double up. Both inputs are sorted oldest first.
export function mergeGlucoseHistory(history, live) {
  if (!live?.length) return history;
  const oldestLive = live[0].timestamp.getTime();
  return [
    ...history.filter((reading) => reading.timestamp.getTime() < oldestLive),
    ...live,
  ];
}

// Folds a refresh of the last few hours into the records already held:
// fresh records replace held ones with the same key, records from before
// `oldest` (ms) drop off, and the result is sorted oldest first.
export function mergeRecentRecords(held, fresh, { keyOf, timeOf, oldest }) {
  const merged = new Map();
  for (const record of held)
    if (timeOf(record) >= oldest) merged.set(keyOf(record), record);
  for (const record of fresh) merged.set(keyOf(record), record);
  return [...merged.values()].sort((a, b) => timeOf(a) - timeOf(b));
}
