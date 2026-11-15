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
