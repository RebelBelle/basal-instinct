export const INSULIN_DIA_HOURS_FALLBACK = 5;

// User-set Temp Rates on Tandem pumps, as labelled by tconnectsync in the
// Nightscout `reason` field of "Temp Basal" treatments.
export const TEMP_BASAL = Object.freeze({
  reasons: Object.freeze(['TempRate', 'TempRateAndAlgorithm']),
  // Missing uploads shorter than this don't split one Temp Rate into two.
  maxGapMs: 6 * 60 * 1000,
  // Without the patched tconnectsync, the Temp Rate % is estimated from the
  // most frequent commanded rate, which needs this many matching entries.
  minRepeatedRates: 2,
  percentStep: 1,
});
