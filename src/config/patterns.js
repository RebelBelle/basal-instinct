import { GLUCOSE_HISTORY } from './glucose.js';

// All loaded history
const GLUCOSE_HISTORY_DAYS = Math.max(...GLUCOSE_HISTORY.periods);

// Glucose after a manual bolus that started in range: how long until glucose
// should be back in range.
export const PATTERN_BOLUS_WINDOW_MINUTES = 180;

// A quick rise with no manual bolus logged around it, a possible forgotten
// bolus: how far glucose must climb (mmol/L) and within how many minutes, how
// long before and after the rise starts a bolus still counts as logged for
// it, and how long after a low a rise is left out, since treating a low
// raises glucose without a bolus.
export const PATTERN_UNLOGGED_RISE = Object.freeze({
  minRise: 3,
  windowMinutes: 45,
  bolusBeforeMinutes: 60,
  bolusAfterMinutes: 15,
  afterLowMinutes: 60,
});

// How a quiet stretch (no manual bolus for `bolusFreeHours` before it or
// during it) is read as a basal check. Control-IQ's automatic boluses still
// count, since a correction is part of what the check looks for. A stretch
// drifts up when it ends at least `minDrift` mmol/L above where it started,
// averaging `edgeReadings` readings at each end so one noisy value can't
// decide it. A pattern needs lows on `lowShare` of the stretches, or drifting
// up or Control-IQ corrections on `highShare`.
export const PATTERN_QUIET = Object.freeze({
  bolusFreeHours: 4,
  minDrift: 1.5,
  edgeReadings: 3,
  lowShare: 0.25,
  highShare: 0.5,
});

// Basal check between meals: daytime stretches (from the end of the
// overnight day part to midnight) over the last `days` days, each the first
// `windowHours` after a quiet stretch begins. Stretches with a quick rise
// and no bolus are left out, since an unlogged meal isn't basal, and so are
// stretches during an insulin stop or `afterStopHours` after it. Fewer than
// `minWindows` stretches leaves the check out.
export const PATTERN_BASAL = Object.freeze({
  days: 14,
  windowHours: 2,
  minWindows: 5,
  afterStopHours: 3,
});

// Overnight basal check, read on quiet nights. Not shown on the Patterns
// card today; kept for a later setup step where the user picks the patterns
// they want to see.
export const PATTERN_OVERNIGHT = Object.freeze({
  nights: 14,
  minNights: 7,
});

// Day parts that missed a consensus goal for time below or above range over
// the last `days` days. Overnight is left out, since the user said nights
// are steady and not a concern.
export const PATTERN_DAY_PARTS = Object.freeze({
  days: 14,
  skipParts: Object.freeze(['overnight']),
});

// The Patterns card shows at most this many lines about today.
export const PATTERNS_MAX_TODAY = 3;

// What lies behind part-of-day highs: the share of high readings that came
// within `mealHours` of a carb bolus, over the same `days` as the day parts.
// At least `mealShare` reads as mostly after meals, at most 1 - `mealShare`
// as mostly between meals. Highs after `stackedMeals` or more carb boluses in
// that time are noted once they make up `stackedShare`. Fewer than `minHighs`
// high readings leaves the cause out.
export const PATTERN_HIGH_CAUSE = Object.freeze({
  mealHours: 3,
  mealShare: 0.6,
  stackedMeals: 2,
  stackedShare: 0.2,
  minHighs: 12,
});

// Meals given as extended boluses compared with other meals over the last
// `days` days (all loaded history, since extended boluses are rare). Each
// group needs `minMeals` that started in range and had a full rise window.
// A typical rise `minRiseDifference` mmol/L apart, or a typical time to peak
// `minPeakDifferenceMinutes` apart, makes a pattern.
export const PATTERN_EXTENDED_MEALS = Object.freeze({
  days: GLUCOSE_HISTORY_DAYS,
  minMeals: 5,
  minRiseDifference: 1,
  minPeakDifferenceMinutes: 30,
});

// Carb ratio and correction factor check, per time slot of each schedule.
// Corrections are rarer, so they look back further.
export const PATTERN_BOLUS_SETTINGS = Object.freeze({
  days: Object.freeze({ meal: 30, correction: GLUCOSE_HISTORY_DAYS }),
  minBoluses: 10,
  lowShare: 0.25,
  highShare: 0.5,
});

// Minutes per point on a pattern card's typical curve
export const PATTERN_CURVE_STEP_MINUTES = 15;

// Readings shown either side of a quick rise on its curve
export const PATTERN_RISE_CONTEXT_MINUTES = 30;
