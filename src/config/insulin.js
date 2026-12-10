export const INSULIN_DIA_HOURS_FALLBACK = 5;

// Nightscout event type of pump boluses, manual and automatic alike.
export const INSULIN_BOLUS_EVENT_TYPE = 'Combo Bolus';
// Nightscout event type of basal rates the pump ran, from tconnectsync.
export const INSULIN_BASAL_EVENT_TYPE = 'Temp Basal';
// Nightscout `notes` that mark a bolus the pump gave on its own.
export const INSULIN_AUTOMATIC_BOLUS_NOTE = 'Automatic Bolus';
// Nightscout `notes` on both parts of an extended bolus: the upfront part and
// the extended part. Only the extended part carries `extendedStart`, added by
// the locally patched tconnectsync (null when the pump's start event wasn't
// in the same sync), and `extendedRequested` when it was stopped early; its
// `created_at` is when delivery finished.
export const INSULIN_EXTENDED_BOLUS_NOTE = 'Extended Bolus';
// IOB treats an extended part as small doses this many minutes apart.
export const INSULIN_EXTENDED_DOSE_STEP_MINUTES = 5;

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

// What screens call each kind of bolus, in one place so the chart, the
// summary card and the Patterns card use the same words. Automatic Bolus
// names no brand (Control-IQ is Tandem's), so it fits any automated pump.
export const INSULIN_BOLUS_LABEL = Object.freeze({
  manual: Object.freeze({ one: 'Manual Bolus', other: 'Manual Boluses' }),
  automatic: Object.freeze({
    one: 'Automatic Bolus',
    other: 'Automatic Boluses',
  }),
});

// Unit of insulin amounts.
export const INSULIN_UNIT = 'u';

// Insulin in the summary card. Delivered basal comes from "Temp Basal"
// entries, which tconnectsync uploads for every basal rate the pump runs
// (profile, Control-IQ, Temp Rate and suspended alike). The pump keeps its
// rate until the next entry, so a gap shorter than `maxGapMs` carries the
// rate on; a longer gap is missing data. A 24-hour stretch counts toward an
// average per day only when entries cover at least `minBasalCoverage` of it,
// so a stretch with missing basal data doesn't pull the average down.
export const INSULIN_SUMMARY = Object.freeze({
  maxGapMs: TEMP_BASAL.maxGapMs,
  minBasalCoverage: 0.9,
});
