export const DATA_SOURCE_FEATURES = Object.freeze({
  clarityCsvImport: false,
});

export const CONNECTION_HEALTH = Object.freeze({
  // Pump data reaches Nightscout in batches: the Tandem app uploads to Tandem
  // Source periodically, and tconnectsync polls it as often as Tandem Source
  // updates, at most every 25 minutes, so data about an hour old is normal.
  pumpStaleAfterMinutes: 120,
});

// Nightscout is the glucose history source beyond Dexcom Share's 24 hours.
export const NIGHTSCOUT_HISTORY = Object.freeze({
  maxDays: 90,
  // Records per request, and a ceiling on requests so a runaway range fails
  // loudly instead of silently truncating.
  pageSize: 2000,
  maxPages: 30,
  // How far back the connection check looks for pump data.
  connectCheckDays: 30,
  // tconnectsync uploads new pump data about every 25 minutes; checking
  // every 5 shows it soon after it lands, and overlapHours keeps each check
  // small.
  refreshIntervalMs: 5 * 60_000,
  // Each refresh loads only the last few hours, since pump data can reach
  // Nightscout late with older timestamps. A full reload now and then
  // catches deletions and backfills older than that.
  overlapHours: 6,
  fullReloadIntervalMs: 60 * 60_000,
});

export const isDexcomShareSource = (source) =>
  source?.startsWith('Dexcom Share');
