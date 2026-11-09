export const DATA_SOURCE_FEATURES = Object.freeze({
  clarityCsvImport: false,
});

export const isDexcomShareSource = (source) =>
  source?.startsWith('Dexcom Share');
