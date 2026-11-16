import {
  PATTERN_BOLUS_MIN_SAMPLE,
  PATTERN_BOLUS_STILL_HIGH_THRESHOLD,
  PATTERN_BOLUS_WINDOW_MINUTES,
} from '../config/patterns.js';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_FRESHNESS,
  GLUCOSE_STATES,
  GLUCOSE_TIME_OUT_OF_RANGE_GOALS,
  glucoseStateFor,
} from '../config/glucose.js';
import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../config/insulin.js';

// Both detectors take readings already limited to the period being summarized;
// `days` names that window in the result.

// Day parts that miss a consensus goal for time below or above range. Lows
// come first since they matter most, then the furthest over goal.
export function detectTimeOfDayPatterns(readings, days) {
  return GLUCOSE_DAY_PARTS.flatMap((part) => {
    const states = readings
      .filter(({ timestamp }) => {
        const hour = timestamp.getHours();
        return hour >= part.startHour && hour < part.endHour;
      })
      .map(({ value }) => glucoseStateFor(value));
    if (!states.length) return [];

    return ['low', 'high'].flatMap((direction) => {
      const share =
        states.filter((state) => state === GLUCOSE_STATES[direction]).length /
        states.length;
      const goal = GLUCOSE_TIME_OUT_OF_RANGE_GOALS[direction];
      if (share <= goal) return [];
      return {
        type: 'time-of-day',
        partId: part.id,
        window: days,
        direction,
        percent: Math.round(share * 100),
        goalPercent: Math.round(goal * 100),
        sampleSize: states.length,
      };
    });
  }).sort(
    (a, b) =>
      (a.direction === 'low' ? 0 : 1) - (b.direction === 'low' ? 0 : 1) ||
      b.percent / b.goalPercent - a.percent / a.goalPercent,
  );
}

// Manual boluses that started in range and were still above target when the
// window ended. Boluses given while already high (corrections), too recent for
// a full window, or without a reading near either end are left out. Returns
// null unless enough boluses stayed high to call it a pattern.
export function detectBolusPatterns(readings, treatments, days) {
  const windowMs = PATTERN_BOLUS_WINDOW_MINUTES * 60_000;
  const toleranceMs = GLUCOSE_FRESHNESS.staleAfterMinutes * 60_000;
  // The latest reading at or shortly before `time`.
  const readingAt = (time) =>
    readings.findLast(({ timestamp }) => {
      const t = timestamp.getTime();
      return t <= time && t > time - toleranceMs;
    });

  const ends = treatments
    .filter(
      // Extended boluses act over hours, so a 3-hour check says little.
      (t) =>
        Number(t.insulin) > 0 &&
        t.notes !== INSULIN_AUTOMATIC_BOLUS_NOTE &&
        t.notes !== INSULIN_EXTENDED_BOLUS_NOTE,
    )
    .map((bolus) => {
      const start = new Date(bolus.created_at).getTime();
      return {
        bolus,
        before: readingAt(start),
        after: readingAt(start + windowMs),
      };
    })
    .filter(
      ({ before, after }) =>
        before &&
        after &&
        glucoseStateFor(before.value) === GLUCOSE_STATES.inRange,
    );
  if (ends.length < PATTERN_BOLUS_MIN_SAMPLE) return null;

  const stillHigh = ends.filter(
    ({ after }) => glucoseStateFor(after.value) === GLUCOSE_STATES.high,
  ).length;
  const share = stillHigh / ends.length;
  if (share < PATTERN_BOLUS_STILL_HIGH_THRESHOLD) return null;

  return {
    type: 'bolus-response',
    window: days,
    stillHigh,
    percent: Math.round(share * 100),
    sampleSize: ends.length,
    // Without logged carbs these can't be called meals.
    withCarbs: ends.every(({ bolus }) => Number(bolus.carbs) > 0),
  };
}
