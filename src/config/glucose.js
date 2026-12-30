export const GLUCOSE_NULL_PLACEHOLDER = '\u2013\u2013';

// One conversion for every source, so the same mg/dL reading always shows the
// same mmol/L value. The factor matches the Dexcom Share client's.
export const MMOL_L_PER_MG_DL = 0.0555;
export const mgDlToMmolL = (mgDl) =>
  Math.round(mgDl * MMOL_L_PER_MG_DL * 10) / 10;

export const GLUCOSE_TARGET = Object.freeze({
  low: 3.9,
  high: 10,
  unit: 'mmol/L',
});

// Urgent low shares the low color. Its threshold comes only from the user's
// Nightscout settings: Dexcom Share sends no thresholds, so without
// Nightscout every reading below range is Low.
export const GLUCOSE_STATES = Object.freeze({
  urgentLow: Object.freeze({ id: 'low', label: 'Urgent Low' }),
  low: Object.freeze({ id: 'low', label: 'Low' }),
  inRange: Object.freeze({ id: 'in-range', label: '' }),
  high: Object.freeze({ id: 'high', label: 'High' }),
});

export function glucoseStateFor(value, { urgentLow = null } = {}) {
  if (urgentLow !== null && value < urgentLow) return GLUCOSE_STATES.urgentLow;
  if (value < GLUCOSE_TARGET.low) return GLUCOSE_STATES.low;
  if (value > GLUCOSE_TARGET.high) return GLUCOSE_STATES.high;
  return GLUCOSE_STATES.inRange;
}

// Share of readings in range that counts as a steady stretch of the day.
export const GLUCOSE_TIME_IN_RANGE_GOAL = 0.7;

// Below the goal but at least this much reads as middling, under it as poor
export const GLUCOSE_TIME_IN_RANGE_FAIR = 0.5;

// The Steady Days card counts this many whole days before today. A day
// counts only with GLUCOSE_HISTORY.minSensorWear of its readings. A week with
// `goodWeek` steady days earns its own cheer.
export const STEADY_DAYS = Object.freeze({ days: 7, goodWeek: 5 });

// Most time a stretch should spend below and above range, from the
// International Consensus on Time in Range (Battelino et al., Diabetes Care
// 2019): under 4% below 3.9 and under 25% above 10.0 mmol/L.
export const GLUCOSE_TIME_OUT_OF_RANGE_GOALS = Object.freeze({
  low: 0.04,
  high: 0.25,
});

// Rolling multi-day summaries, shortest first. Clinical consensus treats 14
// days with at least 70% sensor wear as enough to judge glucose patterns.
export const GLUCOSE_HISTORY = Object.freeze({
  periods: Object.freeze([7, 14, 30, 90]),
  minSensorWear: 0.7,
  readingIntervalMinutes: 5,
});

// Glucose Management Indicator as an A1C-style percentage (Bergenstal et al.,
// 2018): GMI (%) = 3.31 + 0.02392 × mean glucose in mg/dL.
export const glucoseManagementIndicator = (averageMmolL) =>
  3.31 + 0.02392 * (averageMmolL / MMOL_L_PER_MG_DL);

export const GLUCOSE_CHART = Object.freeze({
  min: 0,
  max: 16.6,
  // Time-axis ticks per range, placed on round clock times.
  axisTickCount: 6,
  // Narrow charts drop every other label until each has this many pixels.
  axisLabelMinSpacing: 56,
  // Below this chart width the glucose axis drops "High"/"Low" and narrows.
  compactBelow: 480,
  axisWidth: Object.freeze({ full: 68, compact: 40 }),
  // One class styles axis, tick and target range lines in every chart,
  // so they change together (see .chart-rule in styles.scss).
  ruleClass: 'chart-rule',
  // Area fills fade top to bottom: a soft wash under the readings, and the
  // basal color running into its partner shade
  fade: Object.freeze({ glucose: [0.35, 0], basal: [1, 0.15] }),
  // One hover dot for every series on both charts.
  hoverDot: Object.freeze({ radius: 6, strokeWidth: 3 }),
  // Bolus icons, and extended-bolus delivery bars, share the insulin panel's
  // top row.
  bolusMarker: Object.freeze({ iconSize: 16, barHeight: 3 }),
  // Meal icons sit on the glucose panel's bottom edge, above the bolus icons.
  mealMarker: Object.freeze({ iconSize: 16 }),
});

export const GLUCOSE_FRESHNESS = Object.freeze({
  staleAfterMinutes: 12,
  refreshIntervalMs: 60_000,
});

// The Right Now card compares the latest reading with the one this long
// before it. Its current stretch runs back until the state changes or the
// readings have a gap longer than GLUCOSE_FRESHNESS.staleAfterMinutes.
export const GLUCOSE_RIGHT_NOW = Object.freeze({ changeWindowMinutes: 15 });

// A part of the day still in progress is judged only once it has this much
// data, so one early reading can't decide its share in range.
export const GLUCOSE_DAY_PART_MIN_MINUTES = 60;

export const GLUCOSE_DAY_PARTS = Object.freeze([
  Object.freeze({
    id: 'overnight',
    label: 'Overnight',
    startHour: 0,
    endHour: 5,
  }),
  Object.freeze({ id: 'morning', label: 'Morning', startHour: 5, endHour: 12 }),
  Object.freeze({
    id: 'afternoon',
    label: 'Afternoon',
    startHour: 12,
    endHour: 17,
  }),
  Object.freeze({
    id: 'evening',
    label: 'Evening',
    startHour: 17,
    endHour: 24,
  }),
]);

// Day parts in running text, such as "your afternoons"
export const GLUCOSE_DAY_PART_PLURALS = Object.freeze({
  overnight: 'nights',
  morning: 'mornings',
  afternoon: 'afternoons',
  evening: 'evenings',
});

// Trend arrows and labels, shared by the dashboard reading and the hero preview.
export const TREND_STYLES = Object.freeze({
  UP_FAST: { label: 'Rising Quickly', icon: 'ArrowUpDouble' },
  UP: { label: 'Rising', icon: 'ArrowUp' },
  UP_GENTLE: { label: 'Rising Gently', icon: 'ArrowUpRight' },
  // Not "Steady": the app uses that word only for time in range.
  FLAT: { label: 'Holding', icon: 'ArrowRight' },
  DOWN_GENTLE: { label: 'Falling Gently', icon: 'ArrowDownRight' },
  DOWN: { label: 'Falling', icon: 'ArrowDown' },
  DOWN_FAST: { label: 'Falling Quickly', icon: 'ArrowDownDouble' },
  UNKNOWN: { label: 'Trend Unknown', icon: 'ArrowRight' },
});
