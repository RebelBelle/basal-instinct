import {
  PATTERN_BASAL,
  PATTERN_BOLUS_SETTINGS,
  PATTERN_BOLUS_WINDOW_MINUTES,
  PATTERN_CURVE_STEP_MINUTES,
  PATTERN_EXTENDED_SPLITS,
  PATTERN_HIGH_CAUSE,
  PATTERN_OVERNIGHT,
  PATTERN_QUIET,
  PATTERN_UNLOGGED_RISE,
} from '../config/patterns.js';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_FRESHNESS,
  GLUCOSE_HISTORY,
  GLUCOSE_STATES,
  GLUCOSE_TARGET,
  GLUCOSE_TIME_OUT_OF_RANGE_GOALS,
  glucoseStateFor,
  mgDlToMmolL,
} from '../config/glucose.js';
import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_EXTENDED_BOLUS_NOTE,
  INSULIN_OVERRIDE_NOTES,
} from '../config/insulin.js';
import { meals } from './meals.js';
import { bolusTime, extendedBoluses } from './mergeTreatments.js';

// The period detectors take readings already limited to the period being
// summarized; `days` names that window in the result.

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

const MINUTE_MS = 60_000;

// The median glucose at each step after the `starts` (ms), over `minutes`
function typicalCurve(readings, starts, minutes) {
  const stepMs = PATTERN_CURVE_STEP_MINUTES * MINUTE_MS;
  const steps = Array.from(
    { length: Math.floor(minutes / PATTERN_CURVE_STEP_MINUTES) },
    () => [],
  );
  for (const { timestamp, value } of readings)
    for (const start of starts) {
      const step = Math.floor((timestamp.getTime() - start) / stepMs);
      steps[step]?.push(value);
    }
  return steps.filter((values) => values.length).map(median);
}

// The share of readings in `state` for each hour of the day, null for an hour
// without readings
export function hourlyShares(readings, state) {
  const hours = Array.from({ length: 24 }, () => ({ total: 0, matching: 0 }));
  for (const { timestamp, value } of readings) {
    const hour = hours[timestamp.getHours()];
    hour.total += 1;
    if (glucoseStateFor(value) === state) hour.matching += 1;
  }
  return hours.map(({ total, matching }) => (total ? matching / total : null));
}

const isManualBolus = (treatment) =>
  Number(treatment.insulin) > 0 &&
  treatment.notes !== INSULIN_AUTOMATIC_BOLUS_NOTE;
const isAutomaticBolus = (treatment) =>
  Number(treatment.insulin) > 0 &&
  treatment.notes === INSULIN_AUTOMATIC_BOLUS_NOTE;

// The latest reading at or shortly before `time`.
function readingAt(readings, time) {
  const toleranceMs = GLUCOSE_FRESHNESS.staleAfterMinutes * MINUTE_MS;
  return readings.findLast(({ timestamp }) => {
    const t = timestamp.getTime();
    return t <= time && t > time - toleranceMs;
  });
}

// How glucose went in the PATTERN_BOLUS_WINDOW_MINUTES after each manual
// bolus that started in range. Extended boluses act over hours, so a 3-hour
// check says little; boluses given while already high (corrections), too
// recent for a full window, or without a reading near either end are left
// out. `state` is the glucose state when the window ended; `wentLow` says
// whether any reading in the window was below range. Oldest first.
export function bolusOutcomes(readings, treatments) {
  const windowMs = PATTERN_BOLUS_WINDOW_MINUTES * MINUTE_MS;
  return treatments
    .filter((t) => isManualBolus(t) && t.notes !== INSULIN_EXTENDED_BOLUS_NOTE)
    .map((bolus) => {
      const start = bolusTime(bolus);
      return {
        bolus,
        start,
        before: readingAt(readings, start),
        after: readingAt(readings, start + windowMs),
      };
    })
    .filter(
      ({ before, after }) =>
        before &&
        after &&
        glucoseStateFor(before.value) === GLUCOSE_STATES.inRange,
    )
    .map(({ bolus, start, after }) => ({
      bolus,
      time: new Date(start),
      state: glucoseStateFor(after.value),
      wentLow: readings.some(({ timestamp, value }) => {
        const t = timestamp.getTime();
        return (
          t >= start && t <= start + windowMs && value < GLUCOSE_TARGET.low
        );
      }),
    }))
    .sort((a, b) => a.time - b.time);
}

// Quick rises with no manual bolus logged around their start, most recent
// first: possible forgotten boluses. A rise runs from its start to the peak
// it climbs to without a gap in the readings. Rises soon after a low are left
// out, since treating a low raises glucose without a bolus, and so are rises
// whose bolus could still be on its way: pump data reaches Nightscout late,
// so only rises before `pumpSyncedAt` can be judged.
export function detectUnloggedRises(readings, treatments, pumpSyncedAt) {
  if (!pumpSyncedAt) return [];
  const {
    afterLowMinutes,
    bolusAfterMinutes,
    bolusBeforeMinutes,
    minRise,
    windowMinutes,
  } = PATTERN_UNLOGGED_RISE;
  const gapMs = GLUCOSE_FRESHNESS.staleAfterMinutes * MINUTE_MS;
  const bolusTimes = treatments.filter(isManualBolus).map(bolusTime);
  const rises = [];

  for (let index = 0; index < readings.length; index += 1) {
    const first = readings[index];
    const firstTime = first.timestamp.getTime();
    // The first reading within the window that clears the rise
    let peakIndex = -1;
    for (let next = index + 1; next < readings.length; next += 1) {
      const reading = readings[next];
      const time = reading.timestamp.getTime();
      if (time - readings[next - 1].timestamp.getTime() > gapMs) break;
      if (time - firstTime > windowMinutes * MINUTE_MS) break;
      if (reading.value - first.value >= minRise) {
        peakIndex = next;
        break;
      }
    }
    if (peakIndex < 0) continue;
    // Follow the climb to its top
    while (
      peakIndex + 1 < readings.length &&
      readings[peakIndex + 1].value >= readings[peakIndex].value &&
      readings[peakIndex + 1].timestamp.getTime() -
        readings[peakIndex].timestamp.getTime() <=
        gapMs
    )
      peakIndex += 1;
    const peak = readings[peakIndex];
    // Start where the climb begins, not on the flat stretch before it
    let startIndex = index;
    while (
      startIndex + 1 < peakIndex &&
      readings[startIndex + 1].value <= readings[startIndex].value
    )
      startIndex += 1;
    const start = readings[startIndex];
    const startTime = start.timestamp.getTime();

    const afterLow = readings.some(({ timestamp, value }) => {
      const time = timestamp.getTime();
      return (
        value < GLUCOSE_TARGET.low &&
        time <= startTime &&
        time >= startTime - afterLowMinutes * MINUTE_MS
      );
    });
    const judged =
      startTime + bolusAfterMinutes * MINUTE_MS <= pumpSyncedAt.getTime();
    const logged = bolusTimes.some(
      (time) =>
        time >= startTime - bolusBeforeMinutes * MINUTE_MS &&
        time <= startTime + bolusAfterMinutes * MINUTE_MS,
    );
    if (!afterLow && judged && !logged)
      rises.push({
        type: 'unlogged-rise',
        start: start.timestamp,
        end: peak.timestamp,
        from: start.value,
        to: peak.value,
      });
    index = peakIndex;
  }
  return rises.reverse();
}

const average = (values) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

// Glucose values between `from` and `to` (ms), or null when the sensor
// covered too little of that time.
function valuesBetween(readings, from, to) {
  const values = readings
    .filter(({ timestamp }) => {
      const time = timestamp.getTime();
      return time >= from && time < to;
    })
    .map(({ value }) => value);
  const expected =
    (to - from) / (GLUCOSE_HISTORY.readingIntervalMinutes * MINUTE_MS);
  return values.length / expected < GLUCOSE_HISTORY.minSensorWear
    ? null
    : values;
}

// One quiet window read as a basal check: its drift, whether it went low,
// and Control-IQ corrections during it.
function judgeQuietWindow(values, automaticTimes, from, to) {
  const { edgeReadings, minDrift } = PATTERN_QUIET;
  const drift =
    average(values.slice(-edgeReadings)) -
    average(values.slice(0, edgeReadings));
  const wentLow = values.some((value) => value < GLUCOSE_TARGET.low);
  const corrections = automaticTimes.filter(
    (time) => time >= from && time < to,
  ).length;
  return {
    start: new Date(from),
    drift,
    wentLow,
    corrections,
    roseHigh: !wentLow && (drift >= minDrift || corrections > 0),
  };
}

// Counts and a direction for judged quiet windows, oldest first: 'low' when
// lows came often, 'high' when drifting up or Control-IQ corrections did,
// 'steady' when most stayed level, or null when they were mixed.
function summarizeQuietWindows(windows) {
  const { highShare, lowShare } = PATTERN_QUIET;
  const low = windows.filter(({ wentLow }) => wentLow).length;
  const high = windows.filter(({ roseHigh }) => roseHigh);
  const steady = windows.length - low - high.length;
  return {
    windows: windows.length,
    low,
    high: high.length,
    corrections: windows.filter(({ corrections }) => corrections > 0).length,
    steady,
    typicalDrift: high.length ? median(high.map(({ drift }) => drift)) : null,
    direction:
      low / windows.length >= lowShare
        ? 'low'
        : high.length / windows.length >= highShare
          ? 'high'
          : steady / windows.length >= highShare
            ? 'steady'
            : null,
  };
}

// Judged daytime quiet stretches over the last PATTERN_BASAL.days days (see
// PATTERN_BASAL), each over its first `windowHours`, oldest first.
function quietDaytimeWindows(readings, treatments, end, pumpSyncedAt, stops) {
  const { afterStopHours, days, windowHours } = PATTERN_BASAL;
  const afterStopMs = afterStopHours * 60 * MINUTE_MS;
  const bolusFreeMs = PATTERN_QUIET.bolusFreeHours * 60 * MINUTE_MS;
  const windowMs = windowHours * 60 * MINUTE_MS;
  const overnight = GLUCOSE_DAY_PARTS.find(({ id }) => id === 'overnight');
  const manualTimes = treatments
    .filter(isManualBolus)
    .map(bolusTime)
    .sort((a, b) => a - b);
  const automaticTimes = treatments.filter(isAutomaticBolus).map(bolusTime);
  const judgedUntil = Math.min(end.getTime(), pumpSyncedAt.getTime());

  const first = new Date(end);
  first.setDate(first.getDate() - (days - 1));
  first.setHours(0, 0, 0, 0);
  const rises = detectUnloggedRises(
    readings.filter(({ timestamp }) => timestamp >= first),
    treatments,
    pumpSyncedAt,
  );

  const windows = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const dayStart = new Date(end);
    dayStart.setDate(dayStart.getDate() - back);
    dayStart.setHours(overnight.endHour, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(24, 0, 0, 0);
    // Quiet stretches begin once the last manual bolus is far enough back,
    // and end at the next manual bolus.
    let from = dayStart.getTime();
    const lastBefore = manualTimes.filter((time) => time < from).at(-1);
    if (lastBefore !== undefined)
      from = Math.max(from, lastBefore + bolusFreeMs);
    while (from + windowMs <= Math.min(dayEnd.getTime(), judgedUntil)) {
      const to = from + windowMs;
      const next = manualTimes.find((time) => time >= from);
      if (next !== undefined && next < to) {
        from = next + bolusFreeMs;
        continue;
      }
      const values = valuesBetween(readings, from, to);
      const hasRise = rises.some(
        ({ start, end: riseEnd }) =>
          start.getTime() < to && riseEnd.getTime() > from,
      );
      const nearStop = stops.some(
        ({ start, end: stopEnd }) =>
          start < to && (stopEnd === null || stopEnd + afterStopMs > from),
      );
      if (values && !hasRise && !nearStop)
        windows.push(judgeQuietWindow(values, automaticTimes, from, to));
      // One window per stretch, then wait for the next quiet stretch.
      from = next === undefined ? Infinity : next + bolusFreeMs;
    }
  }
  return windows;
}

// Daytime basal check between meals. Returns the counts and direction from
// summarizeQuietWindows, or null with too few stretches or no pump sync.
export function detectBasalPattern(
  readings,
  treatments,
  end,
  pumpSyncedAt,
  stops = [],
) {
  if (!pumpSyncedAt) return null;
  const windows = quietDaytimeWindows(
    readings,
    treatments,
    end,
    pumpSyncedAt,
    stops,
  );
  if (windows.length < PATTERN_BASAL.minWindows) return null;
  return {
    type: 'basal',
    days: PATTERN_BASAL.days,
    ...summarizeQuietWindows(windows),
  };
}

const inDayParts = (parts, date) =>
  parts.some(
    ({ startHour, endHour }) =>
      date.getHours() >= startHour && date.getHours() < endHour,
  );

// What lay behind the highs in `partIds` over the last `days` days (see
// PATTERN_HIGH_CAUSE). `between` summarizes the quiet stretches in the same
// parts, or is null when too few. `ask` is 'basal' when they drift up, else
// null.
export function detectHighCause(
  readings,
  treatments,
  { partIds, days, end, pumpSyncedAt, stops = [] },
) {
  if (!pumpSyncedAt) return null;
  const { mealHours, mealShare, minHighs, stackedMeals, stackedShare } =
    PATTERN_HIGH_CAUSE;
  const parts = GLUCOSE_DAY_PARTS.filter(({ id }) => partIds.includes(id));
  const first = new Date(end);
  first.setDate(first.getDate() - (days - 1));
  first.setHours(0, 0, 0, 0);
  const judgedUntil = Math.min(end.getTime(), pumpSyncedAt.getTime());
  const highs = readings.filter(
    ({ timestamp, value }) =>
      timestamp >= first &&
      timestamp.getTime() <= judgedUntil &&
      inDayParts(parts, timestamp) &&
      glucoseStateFor(value) === GLUCOSE_STATES.high,
  );
  if (highs.length < minHighs) return null;

  // Each high reading counts by when its stretch above range began, so a
  // high that starts after a meal and lasts past `mealHours` stays a meal's.
  const gapMs = GLUCOSE_FRESHNESS.staleAfterMinutes * MINUTE_MS;
  const highStart = new Map();
  readings.reduce((start, reading, index) => {
    if (glucoseStateFor(reading.value) !== GLUCOSE_STATES.high) return null;
    const previous = readings[index - 1];
    const joined =
      start !== null &&
      reading.timestamp.getTime() - previous.timestamp.getTime() <= gapMs;
    const begin = joined ? start : reading.timestamp.getTime();
    highStart.set(reading, begin);
    return begin;
  }, null);
  const mealMs = mealHours * 60 * MINUTE_MS;
  const mealTimes = meals(treatments).map(({ time }) => time);
  const mealsBefore = highs.map((reading) => {
    const start = highStart.get(reading);
    return mealTimes.filter((meal) => meal <= start && meal > start - mealMs)
      .length;
  });
  const afterMeals =
    mealsBefore.filter((count) => count > 0).length / highs.length;
  const stacked =
    mealsBefore.filter((count) => count >= stackedMeals).length / highs.length;
  const lead =
    afterMeals >= mealShare
      ? 'meals'
      : afterMeals <= 1 - mealShare
        ? 'between-meals'
        : 'mixed';

  const windows = quietDaytimeWindows(
    readings,
    treatments,
    end,
    pumpSyncedAt,
    stops,
  ).filter(({ start }) => inDayParts(parts, start));
  const between =
    windows.length >= PATTERN_BASAL.minWindows
      ? summarizeQuietWindows(windows)
      : null;
  const ask = between?.direction === 'high' ? 'basal' : null;

  return {
    type: 'high-cause',
    highs: highs.length,
    afterMeals,
    stacked: stacked >= stackedShare ? stacked : null,
    lead,
    between,
    ask,
  };
}

const DAY_SECONDS = 24 * 60 * 60;

const settingsAt = ({ current, changes }, time) =>
  changes.findLast((change) => change.time.getTime() <= time)?.after ??
  changes[0]?.before ??
  current;

// Before the first start, the last segment wraps from the day before.
function segmentAt(schedule, seconds) {
  const index = schedule.findLastIndex((entry) => entry.seconds <= seconds);
  const at = index === -1 ? schedule.length - 1 : index;
  return {
    start: schedule[at].seconds,
    end: schedule[at + 1]?.seconds ?? schedule[0].seconds + DAY_SECONDS,
    value: schedule[at].value,
  };
}

// Mixed, overridden and extended boluses don't test one setting, so they're
// left out. A bolus counts only if it used today's value for its time slot: the
// value the pump recorded with it, or, for boluses from the phone, which carry
// none, the setting synced at the time.
export function detectBolusSettings(
  readings,
  treatments,
  { end, pumpSyncedAt, settings },
) {
  if (!pumpSyncedAt || !settings?.current) return null;
  const { days, highShare, lowShare, minBoluses } = PATTERN_BOLUS_SETTINGS;
  const windowMs = PATTERN_BOLUS_WINDOW_MINUTES * MINUTE_MS;
  const firstOf = (kind) => {
    const first = new Date(end);
    first.setDate(first.getDate() - (days[kind] - 1));
    return first.setHours(0, 0, 0, 0);
  };
  const judgedUntil = Math.min(end.getTime(), pumpSyncedAt.getTime());
  const manualTimes = treatments.filter(isManualBolus).map(bolusTime);
  const settingOf = { meal: 'carbRatio', correction: 'correctionFactor' };

  const recordedValue = {
    meal: ({ carbRatio }) => carbRatio,
    correction: ({ correctionFactor }) =>
      correctionFactor && mgDlToMmolL(correctionFactor),
  };

  const kindOf = (bolus) => {
    const food = Number(bolus.foodBolus);
    const correction = Number(bolus.correctionBolus);
    const carbs = Number(bolus.carbs) > 0;
    if (carbs && food > 0 && correction === 0) return 'meal';
    if (!carbs && food === 0 && correction > 0) return 'correction';
    return null;
  };
  const groups = new Map();
  for (const bolus of treatments) {
    if (
      !isManualBolus(bolus) ||
      bolus.foodBolus === undefined ||
      bolus.extendedBolusId ||
      bolus.notes === INSULIN_EXTENDED_BOLUS_NOTE ||
      INSULIN_OVERRIDE_NOTES.some((note) => bolus.notes?.includes(note))
    )
      continue;
    const kind = kindOf(bolus);
    const start = bolusTime(bolus);
    if (!kind || start < firstOf(kind) || start + windowMs > judgedUntil)
      continue;
    const setting = settingOf[kind];
    const schedule = settings.current.schedules[setting];
    if (!schedule?.length) continue;
    const date = new Date(start);
    const seconds =
      date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
    const segment = segmentAt(schedule, seconds);
    const thenSchedule = settingsAt(settings, start).schedules[setting];
    const valueUsed =
      recordedValue[kind](bolus) ??
      (thenSchedule?.length ? segmentAt(thenSchedule, seconds).value : null);
    if (valueUsed !== segment.value) continue;
    if (
      manualTimes.some(
        (time) =>
          time !== start && time > start - windowMs && time <= start + windowMs,
      )
    )
      continue;
    const before = readingAt(readings, start);
    const after = readingAt(readings, start + windowMs);
    const startedAs =
      kind === 'meal' ? GLUCOSE_STATES.inRange : GLUCOSE_STATES.high;
    if (!before || !after || glucoseStateFor(before.value) !== startedAs)
      continue;
    const wentLow = readings.some(({ timestamp, value }) => {
      const t = timestamp.getTime();
      return t >= start && t <= start + windowMs && value < GLUCOSE_TARGET.low;
    });
    const state = glucoseStateFor(after.value);
    const key = `${kind}-${segment.start}`;
    if (!groups.has(key))
      groups.set(key, {
        group: kind,
        setting,
        days: days[kind],
        segment:
          schedule.length > 1
            ? { start: segment.start, end: segment.end % DAY_SECONDS }
            : null,
        outcomes: [],
      });
    groups.get(key).outcomes.push({
      time: date,
      outcome: wentLow
        ? 'low'
        : state === GLUCOSE_STATES.high
          ? 'high'
          : 'in-range',
    });
  }

  const summaries = [...groups.values()]
    .filter(({ outcomes }) => outcomes.length >= minBoluses)
    .map(({ outcomes, ...group }) => {
      const count = (outcome) =>
        outcomes.filter((bolus) => bolus.outcome === outcome).length;
      const low = count('low');
      const high = count('high');
      return {
        ...group,
        boluses: outcomes.length,
        low,
        high,
        inRange: count('in-range'),
        times: outcomes.map(({ time }) => time).sort((a, b) => a - b),
        direction:
          low / outcomes.length >= lowShare
            ? 'low'
            : high / outcomes.length >= highShare
              ? 'high'
              : 'steady',
      };
    })
    .sort(
      (a, b) =>
        a.group.localeCompare(b.group) ||
        (a.segment?.start ?? 0) - (b.segment?.start ?? 0),
    );
  return summaries.length
    ? { type: 'bolus-settings', groups: summaries }
    : null;
}

// "50/50 over 2 hr" for each completed extended bolus that ran its full
// length, by pump bolus ID. Early stops don't test the split.
function extendedSplits(treatments) {
  const { percentStep, durationStepMinutes } = PATTERN_EXTENDED_SPLITS;
  const roundTo = (value, step) => Math.round(value / step) * step;
  return new Map(
    extendedBoluses(treatments)
      .filter(
        (b) =>
          !b.active &&
          b.bolusId &&
          b.requested === null &&
          b.start !== null &&
          b.now > 0 &&
          b.insulin > 0,
      )
      .map((b) => [
        b.bolusId,
        {
          nowPercent: roundTo((b.now / (b.now + b.insulin)) * 100, percentStep),
          minutes: roundTo((b.end - b.start) / MINUTE_MS, durationStepMinutes),
        },
      ]),
  );
}

// How glucose went after meals on each of the two most used extended bolus
// splits (see PATTERN_EXTENDED_SPLITS), the one with more time in range
// first. Null without two such splits that differ enough.
export function detectExtendedSplitPattern(
  readings,
  treatments,
  end,
  pumpSyncedAt,
) {
  if (!pumpSyncedAt) return null;
  const {
    days,
    windowMinutes,
    minMeals,
    minCoverage,
    minDifference,
    durationStepMinutes,
  } = PATTERN_EXTENDED_SPLITS;
  const first = new Date(end);
  first.setDate(first.getDate() - (days - 1));
  first.setHours(0, 0, 0, 0);
  const windowMs = windowMinutes * MINUTE_MS;
  const lastEnd = Math.min(end.getTime(), pumpSyncedAt.getTime());
  const expected = windowMinutes / GLUCOSE_HISTORY.readingIntervalMinutes;
  const splits = extendedSplits(treatments);
  const allMeals = meals(treatments);
  const groups = new Map();
  for (const { time, bolusId } of allMeals) {
    const split = splits.get(bolusId);
    const start = readingAt(readings, time);
    if (
      !split ||
      time < first.getTime() ||
      time + windowMs > lastEnd ||
      !start ||
      glucoseStateFor(start.value) !== GLUCOSE_STATES.inRange ||
      allMeals.some(
        (other) => other.time > time && other.time <= time + windowMs,
      )
    )
      continue;
    const after = readings.filter(({ timestamp }) => {
      const t = timestamp.getTime();
      return t > time && t <= time + windowMs;
    });
    if (after.length < expected * minCoverage) continue;
    const key = `${split.nowPercent} ${split.minutes}`;
    const group = groups.get(key) ?? { ...split, results: [] };
    group.results.push({
      time,
      inRange:
        after.filter(
          ({ value }) => glucoseStateFor(value) === GLUCOSE_STATES.inRange,
        ).length / after.length,
      low: after.some(({ value }) => value < GLUCOSE_TARGET.low),
    });
    groups.set(key, group);
  }

  const compared = [...groups.values()]
    .filter(
      ({ results, minutes }) =>
        results.length >= minMeals && minutes >= durationStepMinutes,
    )
    .sort((a, b) => b.results.length - a.results.length)
    .slice(0, 2)
    .map(({ nowPercent, minutes, results }) => ({
      nowPercent,
      minutes,
      meals: results.length,
      inRange:
        results.reduce((sum, { inRange }) => sum + inRange, 0) / results.length,
      lows: results.filter(({ low }) => low).length,
      curve: typicalCurve(
        readings,
        results.map(({ time }) => time),
        windowMinutes,
      ),
    }))
    .sort((a, b) => b.inRange - a.inRange);
  if (compared.length < 2) return null;
  const [better, other] = compared;
  if (better.inRange - other.inRange < minDifference) return null;
  return { type: 'extended-splits', days, better, other };
}

// The last PATTERN_OVERNIGHT.nights nights that ended by `end`, each read as
// a basal check on quiet nights only (see PATTERN_QUIET). Nights the sensor
// or pump data doesn't fully cover are left out. Returns the counts and
// direction from summarizeQuietWindows, or null with too few quiet nights.
// Not shown today; kept for a later setup step where the user picks patterns.
export function detectOvernightPattern(
  readings,
  treatments,
  end,
  pumpSyncedAt,
) {
  if (!pumpSyncedAt) return null;
  const { minNights, nights } = PATTERN_OVERNIGHT;
  const bolusFreeMs = PATTERN_QUIET.bolusFreeHours * 60 * MINUTE_MS;
  const overnight = GLUCOSE_DAY_PARTS.find(({ id }) => id === 'overnight');
  const manualTimes = treatments.filter(isManualBolus).map(bolusTime);
  const automaticTimes = treatments.filter(isAutomaticBolus).map(bolusTime);

  const quiet = [];
  // Calendar nights, newest first, until `nights` of them have ended. Nights
  // after the last pump sync count toward the window but can't be judged.
  for (let back = 0, ended = 0; ended < nights; back += 1) {
    const nightStart = new Date(end);
    nightStart.setDate(nightStart.getDate() - back);
    nightStart.setHours(overnight.startHour, 0, 0, 0);
    const nightEnd = new Date(nightStart);
    nightEnd.setHours(overnight.endHour);
    if (nightEnd > end) continue;
    ended += 1;
    if (nightEnd > pumpSyncedAt) continue;

    const from = nightStart.getTime();
    const to = nightEnd.getTime();
    const values = valuesBetween(readings, from, to);
    if (!values) continue;
    if (manualTimes.some((time) => time >= from - bolusFreeMs && time < to))
      continue;
    quiet.unshift(judgeQuietWindow(values, automaticTimes, from, to));
  }
  if (quiet.length < minNights) return null;
  return { type: 'overnight', nights, ...summarizeQuietWindows(quiet) };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
