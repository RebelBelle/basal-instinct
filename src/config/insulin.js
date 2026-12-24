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

// The pump's own insulin on board, uploaded by the patched tconnectsync.
export const INSULIN_ON_BOARD = Object.freeze({
  label: 'Insulin on Board',
  // The pump records it about every 10 minutes, or every hour while it's zero
  maxGapMinutes: 15,
  maxZeroGapMinutes: 65,
  // Covers the longest chart range
  historyHours: 24,
});

// Pump activity modes, by the event type tconnectsync uploads.
export const PUMP_ACTIVITY = Object.freeze({
  labels: Object.freeze({
    Sleep: 'Sleep Activity',
    Exercise: 'Exercise Activity',
  }),
  icons: Object.freeze({ Sleep: 'Moon', Exercise: 'Running' }),
  // Ends the `reason` of a mode the pump hasn't turned off yet.
  runningSuffix: 'Not Ended',
  // Fetched further back than the chart, for a mode that began before it.
  lookbackHours: 24,
});

// Basal the pump set to 0 by itself, which it records as a basal entry rather
// than a suspension.
export const AUTOMATIC_PAUSE = Object.freeze({
  label: 'Auto Suspend',
  reason: 'Algorithm',
  // Missing uploads shorter than this don't split one pause into two.
  maxGapMs: 6 * 60 * 1000,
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

// A longer gap between the pump's basal totals is missing data. A day counts
// toward an average only when they cover `minBasalCoverage` of it.
export const INSULIN_SUMMARY = Object.freeze({
  maxGapMs: INSULIN_ON_BOARD.maxZeroGapMinutes * 60_000,
  minBasalCoverage: 0.9,
});

// Pump events from tconnectsync that stop insulin, or happen while it's
// stopped. A stop runs from a Basal Suspension to the next Basal Resume.
export const INSULIN_STOP_EVENT_TYPES = Object.freeze({
  suspension: 'Basal Suspension',
  resume: 'Basal Resume',
  alarm: 'Alarm',
  // Every fill has this type; its `reason` starts with one of `fillReasons`
  fill: 'Site Change',
  fillReasons: Object.freeze({
    cartridge: 'Cartridge Filled',
    tubing: 'Tubing Filled',
    cannula: 'Cannula Filled',
  }),
});

// Why insulin stopped, read from the suspension's `reason` (tconnectsync's
// suspend reason names), or from fills during it. A plain stop has no label.
// Alarms and fills count when they fall within `matchMinutes` of the stop.
export const INSULIN_STOP = Object.freeze({
  label: 'Insulin Stop',
  matchMinutes: 5,
  causes: Object.freeze({
    manual: 'Manual',
    cartridge: 'Cartridge Change',
    alarm: 'Pump Alarm',
    fault: 'Pump Fault',
    lowSuspend: 'Low Glucose',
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
