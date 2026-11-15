export const DATA_SOURCE_FEATURES = Object.freeze({
  clarityCsvImport: false,
});

export const CONNECTION_HEALTH = Object.freeze({
  // Pump data reaches Nightscout in batches: the Tandem app uploads to Tandem
  // Source periodically, and tconnectsync polls it every 25 minutes by
  // default, so data about an hour old is normal.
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
  // tconnectsync checks for new pump data every 5 minutes.
  refreshIntervalMs: 5 * 60_000,
});

export const isDexcomShareSource = (source) =>
  source?.startsWith('Dexcom Share');
