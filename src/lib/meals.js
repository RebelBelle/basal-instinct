import { GLUCOSE_HISTORY } from '../config/glucose.js';
import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../config/insulin.js';
import { MEAL_RISE } from '../config/meals.js';
import { isExtendedBolusPart } from './mergeTreatments.js';

const MINUTE_MS = 60_000;

// Manual meals from boluses, oldest first, as { time, carbs, extended } with
// time in ms. `extended` marks a meal given as an extended bolus, and
// `bolusId` links it to the pump bolus when known.
export function meals(treatments) {
  const mealsByBolusId = new Map();
  const list = [];
  for (const treatment of treatments) {
    const activeExtended =
      treatment.extendedActive === true && isExtendedBolusPart(treatment);
    if (
      treatment.eventType !== INSULIN_BOLUS_EVENT_TYPE ||
      treatment.notes === INSULIN_AUTOMATIC_BOLUS_NOTE ||
      (isExtendedBolusPart(treatment) &&
        !activeExtended &&
        !(Number(treatment.carbs) > 0)) ||
      !(Number(treatment.carbs) > 0)
    )
      continue;

    const meal = {
      time: new Date(
        treatment.bolusStartedAt ??
          (activeExtended ? treatment.extendedStart : treatment.created_at),
      ).getTime(),
      carbs: Number(treatment.carbs),
      extended:
        Boolean(treatment.extendedBolusId) ||
        treatment.notes === INSULIN_EXTENDED_BOLUS_NOTE,
      bolusId: treatment.extendedBolusId ?? null,
      activeExtended,
    };
    if (!treatment.extendedBolusId) {
      list.push(meal);
      continue;
    }

    const existing = mealsByBolusId.get(treatment.extendedBolusId);
    if (!existing || activeExtended) {
      mealsByBolusId.set(treatment.extendedBolusId, meal);
    }
  }

  return [...list, ...mealsByBolusId.values()]
    .map(({ time, carbs, extended, bolusId }) => ({
      time,
      carbs,
      extended,
      bolusId,
    }))
    .sort((a, b) => a.time - b.time);
}

// Carbs of the meals after `start` up to `end`, times in ms.
export function totalCarbs(treatments, start, end) {
  return meals(treatments)
    .filter((meal) => meal.time > start && meal.time <= end)
    .reduce((sum, meal) => sum + meal.carbs, 0);
}

// Average carbs per day over the first `days` of `stretches` (from
// `dailyStretches`), counting only stretches with enough pump data, the same
// as the insulin average. Null when none qualify.
export function averageDailyCarbs(treatments, stretches, days) {
  const counted = stretches.slice(0, days).filter((stretch) => stretch.counted);
  if (!counted.length) return null;
  const carbs = meals(treatments)
    .filter((meal) =>
      counted.some(
        (stretch) => meal.time > stretch.start && meal.time <= stretch.end,
      ),
    )
    .reduce((sum, meal) => sum + meal.carbs, 0);
  return carbs / counted.length;
}

// Each meal with its rise: `start` is the reading nearest the meal, `peak`
// the highest reading after it in its window, and `minutesToPeak` the time
// between the meal and the peak. `outcome` says how to read the peak:
// - 'open': the window is still open, so it's the highest so far
// - 'no-clear-rise': less than MEAL_RISE.minRise above the start, or
//   'no-rise-yet' while the window is still open
// - 'cut-short': the next meal came while glucose was still at its highest
// - 'peak': a peak
// A meal without a reading near it, or with too few readings in its window,
// has `peak: null`.
// `readings` are { timestamp: Date, value } in mmol/L.
export function mealRises(readings, treatments, { now = new Date() } = {}) {
  const points = readings
    .map(({ timestamp, value }) => ({ time: timestamp.getTime(), value }))
    .sort((a, b) => a.time - b.time);
  const list = meals(treatments);

  return list.map((meal, index) => {
    const next = list[index + 1];
    const windowEnd = Math.min(
      meal.time + MEAL_RISE.windowMinutes * MINUTE_MS,
      next ? next.time : Infinity,
    );
    const end = Math.min(windowEnd, now.getTime());
    const noRise = { ...meal, windowEnd, start: null, peak: null };

    const start = points.reduce((nearest, point) => {
      const gap = Math.abs(point.time - meal.time);
      return gap <= MEAL_RISE.startToleranceMinutes * MINUTE_MS &&
        (!nearest || gap < Math.abs(nearest.time - meal.time))
        ? point
        : nearest;
    }, null);
    const after = points.filter(
      (point) => point.time > meal.time && point.time <= end,
    );
    const expected =
      (end - meal.time) / (GLUCOSE_HISTORY.readingIntervalMinutes * MINUTE_MS);
    if (!start || !after.length || after.length < expected * MEAL_RISE.minWear)
      return noRise;

    // The first of equal highs, so a plateau peaks where it starts
    const peak = after.reduce((high, point) =>
      point.value > high.value ? point : high,
    );
    const rise = Math.round((peak.value - start.value) * 10) / 10;
    const open = now.getTime() < windowEnd;
    let outcome = 'peak';
    if (rise < MEAL_RISE.minRise)
      outcome = open ? 'no-rise-yet' : 'no-clear-rise';
    else if (open) outcome = 'open';
    else if (next?.time === windowEnd && after.at(-1).value === peak.value)
      outcome = 'cut-short';
    return {
      ...meal,
      windowEnd,
      start,
      peak,
      rise,
      minutesToPeak: Math.round((peak.time - meal.time) / MINUTE_MS),
      outcome,
    };
  });
}

// The meal whose window holds `time`, for drawing its rise on hover.
export function mealAt(rises, time) {
  return (
    rises.findLast(
      (meal) => meal.peak && time >= meal.time && time <= meal.windowEnd,
    ) ?? null
  );
}
