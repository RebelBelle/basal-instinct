export const DATA_SOURCE_FEATURES = Object.freeze({
  clarityCsvImport: false,
});

export const CONNECTION_HEALTH = Object.freeze({
  // Pump data reaches Nightscout in batches: the Tandem app uploads to Tandem
  // Source periodically, and tconnectsync polls it every 25 minutes by
  // default, so data about an hour old is normal.
  pumpStaleAfterMinutes: 120,
});

export const isDexcomShareSource = (source) =>
  source?.startsWith('Dexcom Share');
