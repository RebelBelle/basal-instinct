import {
  PATTERN_LOOKBACK_DAYS,
  PATTERN_OUT_OF_RANGE_THRESHOLD,
} from '../config/patterns';
import { GLUCOSE_DAY_PARTS, glucoseStateFor } from '../config/glucose';

export function detectTimeOfDayPatterns(glucoseData) {
  const cutoff = Date.now() - PATTERN_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  const recent = glucoseData.filter((r) => r.date >= cutoff);

  return GLUCOSE_DAY_PARTS.map((part) => {
    const inWindow = recent.filter((r) => {
      const hour = new Date(r.date).getHours();
      return hour >= part.startHour && hour < part.endHour;
    });

    if (inWindow.length === 0) return null;

    const outOfRange = inWindow
      .map((r) => ({ reading: r, state: glucoseStateFor(r.sgv) }))
      .filter(({ state }) => state.id !== 'in-range');

    const ratio = outOfRange.length / inWindow.length;
    if (ratio < PATTERN_OUT_OF_RANGE_THRESHOLD) return null;

    const direction =
      outOfRange.filter(({ state }) => state.id === 'high').length >=
      outOfRange.length / 2
        ? 'high'
        : 'low';

    return {
      type: 'time_of_day_out_of_range',
      window: part.label,
      direction,
      ratio: Math.round(ratio * 100),
      sampleSize: inWindow.length,
    };
  }).filter(Boolean);
}
