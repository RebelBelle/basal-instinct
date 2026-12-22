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
// On these boluses `foodBolus` and `correctionBolus` hold the pump's
// suggestion, not what was given.
export const INSULIN_OVERRIDE_NOTES = Object.freeze([
  '(Override)',
  '(Declined Correction)',
]);
// Insulin on board treats basal and extended parts as small doses this many
// minutes apart.
export const INSULIN_DOSE_STEP_MINUTES = 5;

export const INSULIN_ON_BOARD = Object.freeze({
  label: 'Insulin on Board',
  // When a dose works hardest. Fitted to the insulin on board a t:slim X2
  // used in its own correction boluses.
  peakMinutes: 65,
  // Longest insulin duration a pump profile allows
  maxDurationHours: 8,
});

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

// Bolus names on every screen. Brand-free, to fit any automated pump.
export const INSULIN_BOLUS_LABEL = Object.freeze({
  manual: Object.freeze({ one: 'Manual Bolus', other: 'Manual Boluses' }),
  automatic: Object.freeze({
    one: 'Automatic Bolus',
    other: 'Automatic Boluses',
  }),
});

// Unit of insulin amounts.
export const INSULIN_UNIT = 'u';

// Delivered basal comes from Temp Basal entries. A gap under `maxGapMs`
// keeps the last rate; a longer one is missing data. A day counts toward an
// average only when basal entries cover `minBasalCoverage` of it.
export const INSULIN_SUMMARY = Object.freeze({
  maxGapMs: TEMP_BASAL.maxGapMs,
  minBasalCoverage: 0.9,
});

// Pump events from tconnectsync that stop insulin, or happen while it's
// stopped. A stop runs from a Basal Suspension to the next Basal Resume.
export const INSULIN_STOP_EVENT_TYPES = Object.freeze({
  suspension: 'Basal Suspension',
  resume: 'Basal Resume',
  alarm: 'Alarm',
  cartridge: 'Insulin Change',
  cannula: 'Site Change',
  // Tubing fills come as a Note whose reason starts with `tubingReason`
  note: 'Note',
  tubingReason: 'Tubing Filled',
});

// Why insulin stopped, read from the suspension's `reason` (tconnectsync's
// suspend reason names), or from fills during it. A plain stop has no label.
// Alarms and fills count when they fall within `matchMinutes` of the stop.
export const INSULIN_STOP = Object.freeze({
  label: 'Insulin Stopped',
  matchMinutes: 5,
  causes: Object.freeze({
    cartridge: 'Cartridge Change',
    alarm: 'Pump Alarm',
    fault: 'Pump Fault',
    lowSuspend: 'Low Suspend',
  }),
  reasons: Object.freeze({
    alarm: 'TerminatedByAlarm',
    fault: 'TerminatedByMalfunction',
    lowSuspend: 'AutoSuspendByPlgs',
  }),
  // Alarm names tconnectsync uploads, matched by part of the name
  alarms: Object.freeze([
    Object.freeze({ match: 'Occlusion', label: 'Occlusion' }),
    Object.freeze({ match: 'EmptyCartridge', label: 'Empty Cartridge' }),
    Object.freeze({ match: 'Battery', label: 'Battery Empty' }),
  ]),
  fills: Object.freeze({
    cartridge: 'Cartridge filled',
    tubing: 'Tubing primed',
    cannula: 'Cannula filled',
  }),
});
