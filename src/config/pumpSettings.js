import { GLUCOSE_TARGET } from './glucose.js';

// Before and after a pump settings change: each side covers up to
// `windowDays`, and needs at least `minDays` plus GLUCOSE_HISTORY.minSensorWear
// to be compared. Changes less than `minDays` apart are grouped into one
// change, so a quick follow-up tweak isn't judged on a day or two of data.
export const PUMP_SETTINGS_COMPARE = Object.freeze({
  windowDays: 14,
  minDays: 7,
});

// How long the outcome of a change stays on the Patterns card after its
// after side has filled `windowDays`, and how far time in range (share) or
// time below range must move to count as better, worse or more lows. More
// lows also needs time below to miss GLUCOSE_TIME_OUT_OF_RANGE_GOALS.low.
export const PUMP_SETTINGS_OUTCOME = Object.freeze({
  showDays: 14,
  inRangeStep: 0.05,
  belowStep: 0.02,
});

// Marker in the `enteredBy` of profile docs uploaded from the pump, as
// tconnectsync writes it ("Pump (tconnectsync)").
export const PUMP_SETTINGS_UPLOADER = 'tconnectsync';

// Pump settings read from a Nightscout profile: each setting's schedule key,
// label, unit, and whether it holds glucose values, which are converted to
// mmol/L.
export const PUMP_SETTINGS_SCHEDULES = Object.freeze({
  basal: Object.freeze({
    key: 'basal',
    label: 'Basal Rate',
    unit: 'u/hr',
    glucose: false,
  }),
  carbRatio: Object.freeze({
    key: 'carbratio',
    label: 'Carb Ratio',
    unit: 'g/u',
    glucose: false,
  }),
  correctionFactor: Object.freeze({
    key: 'sens',
    label: 'Correction Factor',
    unit: `${GLUCOSE_TARGET.unit} per u`,
    glucose: true,
  }),
  targetLow: Object.freeze({
    key: 'target_low',
    label: 'Target Low',
    unit: GLUCOSE_TARGET.unit,
    glucose: true,
  }),
  targetHigh: Object.freeze({
    key: 'target_high',
    label: 'Target High',
    unit: GLUCOSE_TARGET.unit,
    glucose: true,
  }),
});

export const PUMP_SETTINGS_DIA = Object.freeze({
  label: 'Insulin Duration',
  unit: 'hr',
});
