import {
  GLUCOSE_TIME_IN_RANGE_FAIR,
  GLUCOSE_TIME_IN_RANGE_GOAL,
} from '../config/glucose.js';

// The color a stat takes: each name is a `.tone-*` class in styles.scss
const STATE_TONES = Object.freeze({
  low: 'danger',
  'in-range': 'success',
  high: 'warning',
  question: 'secondary',
  muted: 'muted',
});

export const toneClass = (state) => `tone-${STATE_TONES[state]}`;

// Judged on the rounded percentage, so the color matches the number shown
export function timeInRangeTone(share) {
  const shown = Math.round(share * 100) / 100;
  if (shown >= GLUCOSE_TIME_IN_RANGE_GOAL) return 'tone-success';
  return shown >= GLUCOSE_TIME_IN_RANGE_FAIR ? 'tone-warning' : 'tone-danger';
}
