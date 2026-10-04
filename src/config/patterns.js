export const PATTERN_LOOKBACK_DAYS = 3;
export const PATTERN_OUT_OF_RANGE_THRESHOLD = 0.5; // 50%+ of readings out of range = flag

export const PATTERN_RANGE_OPTIONS = Object.freeze([
  Object.freeze({ id: 'today', label: 'Today', days: 1 }),
  Object.freeze({ id: '7d', label: '7 Days', days: 7 }),
  Object.freeze({ id: '14d', label: '14 Days', days: 14 }),
]);
