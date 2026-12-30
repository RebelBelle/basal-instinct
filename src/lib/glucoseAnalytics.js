import {
  GLUCOSE_DAY_PART_MIN_MINUTES,
  GLUCOSE_DAY_PARTS,
  GLUCOSE_FRESHNESS,
  GLUCOSE_HISTORY,
  GLUCOSE_RIGHT_NOW,
  GLUCOSE_TARGET,
  GLUCOSE_TIME_IN_RANGE_GOAL,
  glucoseManagementIndicator,
  GLUCOSE_STATES,
  glucoseStateFor,
  STEADY_DAYS,
} from '../config/glucose.js';
import {
  PATTERNS_MAX_TODAY,
  PATTERN_BOLUS_WINDOW_MINUTES,
  PATTERN_DAY_PARTS,
  PATTERN_RISE_CONTEXT_MINUTES,
} from '../config/patterns.js';
import {
  bolusOutcomes,
  detectBasalPattern,
  detectExtendedMealPattern,
  hourlyShares,
  detectBolusSettings,
  detectHighCause,
  detectTimeOfDayPatterns,
  detectUnloggedRises,
} from './detectPatterns.js';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Share of values below, inside and above the target range.
export function rangeShares(values) {
  const share = (test) => values.filter(test).length / values.length;
  return {
    below: share((value) => value < GLUCOSE_TARGET.low),
    inRange: share(
      (value) => value >= GLUCOSE_TARGET.low && value <= GLUCOSE_TARGET.high,
    ),
    above: share((value) => value > GLUCOSE_TARGET.high),
  };
}

export function summarizeDay(allReadings) {
  if (!allReadings.length) return null;
  const latest = allReadings.at(-1);
  const latestDay = latest.timestamp.toDateString();
  const readings = allReadings.filter(
    (reading) => reading.timestamp.toDateString() === latestDay,
  );
  const values = readings.map((reading) => reading.value);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const highest = readings.reduce((best, reading) =>
    reading.value > best.value ? reading : best,
  );
  const lowest = readings.reduce((best, reading) =>
    reading.value < best.value ? reading : best,
  );
  const previous = readings.at(-2);

  return {
    readings,
    latest,
    average,
    ...rangeShares(values),
    highest,
    lowest,
    delta: previous ? latest.value - previous.value : 0,
  };
}

export function summarizeDayParts(allReadings, now = new Date()) {
  const latestDay =
    allReadings.at(-1)?.timestamp.toDateString() ?? now.toDateString();
  const isToday = latestDay === now.toDateString();

  return GLUCOSE_DAY_PARTS.map((period) => {
    const isUpcoming = isToday && now.getHours() < period.startHour;
    const inProgress =
      isToday && !isUpcoming && now.getHours() < period.endHour;
    const readings =
      latestDay && !isUpcoming
        ? allReadings.filter((reading) => {
            const hour = reading.timestamp.getHours();
            const isFutureReading =
              isToday && reading.timestamp.getTime() > now.getTime();
            return (
              !isFutureReading &&
              reading.timestamp.toDateString() === latestDay &&
              hour >= period.startHour &&
              hour < period.endHour
            );
          })
        : [];
    const shares = readings.length
      ? rangeShares(readings.map(({ value }) => value))
      : { below: null, inRange: null, above: null };

    const judged =
      !inProgress ||
      readings.length * GLUCOSE_HISTORY.readingIntervalMinutes >=
        GLUCOSE_DAY_PART_MIN_MINUTES;

    // 'started': in progress with too little data to judge yet
    const status = isUpcoming
      ? 'upcoming'
      : !readings.length
        ? 'empty'
        : judged
          ? 'available'
          : 'started';

    return {
      ...period,
      readingCount: readings.length,
      inProgress,
      ...shares,
      status,
    };
  });
}

function summarizeHistoryDayParts(readings, start, end) {
  const { minSensorWear, readingIntervalMinutes } = GLUCOSE_HISTORY;
  const readingsByDay = new Map();
  for (const reading of readings) {
    const day = new Date(reading.timestamp);
    day.setHours(0, 0, 0, 0);
    const key = day.getTime();
    if (!readingsByDay.has(key)) readingsByDay.set(key, []);
    readingsByDay.get(key).push(reading);
  }

  const sharesByPart = new Map(GLUCOSE_DAY_PARTS.map(({ id }) => [id, []]));
  const day = new Date(start);
  day.setHours(0, 0, 0, 0);
  for (; day.getTime() < end.getTime(); day.setDate(day.getDate() + 1)) {
    const dayReadings = readingsByDay.get(day.getTime()) ?? [];
    for (const part of GLUCOSE_DAY_PARTS) {
      const partStart = new Date(day);
      partStart.setHours(part.startHour, 0, 0, 0);
      const partEnd = new Date(day);
      partEnd.setHours(part.endHour, 0, 0, 0);
      // Partial parts at either edge would make the daily averages uneven.
      if (partStart < start || partEnd > end) continue;

      const partReadings = dayReadings.filter(
        ({ timestamp }) => timestamp >= partStart && timestamp < partEnd,
      );
      const expectedReadings =
        (partEnd.getTime() - partStart.getTime()) /
        (readingIntervalMinutes * MINUTE_MS);
      if (partReadings.length / expectedReadings < minSensorWear) continue;

      sharesByPart
        .get(part.id)
        .push(rangeShares(partReadings.map(({ value }) => value)));
    }
  }

  return GLUCOSE_DAY_PARTS.map((part) => {
    const dailyShares = sharesByPart.get(part.id);
    if (!dailyShares.length)
      return {
        ...part,
        below: null,
        inRange: null,
        above: null,
        status: 'empty',
      };

    // Every qualifying day contributes equally, regardless of reading count.
    const mean = (key) =>
      dailyShares.reduce((sum, shares) => sum + shares[key], 0) /
      dailyShares.length;
    return {
      ...part,
      below: mean('below'),
      inRange: mean('inRange'),
      above: mean('above'),
      status: 'available',
    };
  });
}

// Rolling summary of the last `days`, ending at `end`. Sensor wear compares
// readings received with readings a sensor would send. `historyStart` is when
// the user's history begins, if known; days covered count from it, so a
// sensor gap at the start of the window lowers sensor wear rather than
// looking like history that only just began.
export function summarizeHistory(allReadings, end, days, historyStart = null) {
  const { minSensorWear, readingIntervalMinutes } = GLUCOSE_HISTORY;
  const start = end.getTime() - days * DAY_MS;
  const readings = allReadings.filter((reading) => {
    const time = reading.timestamp.getTime();
    return time > start && time <= end.getTime();
  });
  if (!readings.length) return null;
  const dayParts = summarizeHistoryDayParts(readings, new Date(start), end);

  const values = readings.map((reading) => reading.value);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const firstTime = Math.max(
    Math.min(
      historyStart?.getTime() ?? Infinity,
      readings[0].timestamp.getTime(),
    ),
    start,
  );
  // Wear only counts time the user's history covers, so a young history
  // isn't marked down for days before it began.
  const coveredMs = end.getTime() - firstTime;
  const expectedReadings = coveredMs / (readingIntervalMinutes * 60_000);
  const sensorWear = Math.min(readings.length / expectedReadings, 1);
  const daysCovered = Math.min(Math.ceil(coveredMs / DAY_MS), days);

  return {
    days,
    start: new Date(start),
    end,
    daysCovered,
    readingCount: readings.length,
    dayParts,
    ...rangeShares(values),
    average,
    gmi: glucoseManagementIndicator(average),
    sensorWear,
    enoughData: daysCovered >= days && sensorWear >= minSensorWear,
  };
}

// Every GLUCOSE_HISTORY period, each with a status:
// - 'ready': history covers the whole period, so its label is true
// - 'too-short': history doesn't cover the whole period yet; showing numbers
//   would put a shorter window under a longer period's name
// - 'empty': no readings in the window at all
// `historyDays` is how far back the user's history reaches.
export function summarizeHistoryPeriods(
  allReadings,
  end = new Date(),
  historyStart = null,
) {
  const firstTime = Math.min(
    historyStart?.getTime() ?? Infinity,
    allReadings[0]?.timestamp.getTime() ?? Infinity,
  );
  const historyDays = Number.isFinite(firstTime)
    ? Math.ceil((end.getTime() - firstTime) / DAY_MS)
    : 0;

  return GLUCOSE_HISTORY.periods.map((days) => {
    const summary = summarizeHistory(allReadings, end, days, historyStart);
    const status = !summary
      ? 'empty'
      : summary.daysCovered < days
        ? 'too-short'
        : 'ready';
    return { days, status, historyDays, summary };
  });
}

// The last `days` whole days before `end`'s day, oldest first, each marked
// 'steady' (time in range at or above the goal), 'missed', or 'empty' when
// the sensor sent too few readings to judge it. `streak` counts steady days
// in a row ending yesterday, looking back through all of `allReadings`.
export function summarizeSteadyDays(
  allReadings,
  end = new Date(),
  days = STEADY_DAYS.days,
) {
  const { minSensorWear, readingIntervalMinutes } = GLUCOSE_HISTORY;
  const expectedReadings = (24 * 60) / readingIntervalMinutes;
  const today = new Date(end);
  today.setHours(0, 0, 0, 0);
  const dayBefore = (date, count) => {
    const day = new Date(date);
    day.setDate(day.getDate() - count);
    return day;
  };

  const valuesByDay = new Map();
  for (const reading of allReadings) {
    if (reading.timestamp >= today) continue;
    const key = reading.timestamp.toDateString();
    if (!valuesByDay.has(key)) valuesByDay.set(key, []);
    valuesByDay.get(key).push(reading.value);
  }

  const summarizeDay = (date) => {
    const values = valuesByDay.get(date.toDateString()) ?? [];
    const inRange =
      values.length / expectedReadings >= minSensorWear
        ? rangeShares(values).inRange
        : null;
    const status =
      inRange === null
        ? 'empty'
        : inRange >= GLUCOSE_TIME_IN_RANGE_GOAL
          ? 'steady'
          : 'missed';
    return { date, inRange, status };
  };

  const summaries = Array.from({ length: days }, (_, index) =>
    summarizeDay(dayBefore(today, days - index)),
  );

  let streak = 0;
  while (
    valuesByDay.has(dayBefore(today, streak + 1).toDateString()) &&
    summarizeDay(dayBefore(today, streak + 1)).status === 'steady'
  )
    streak += 1;

  return {
    days: summaries,
    steadyCount: summaries.filter((day) => day.status === 'steady').length,
    judgedCount: summaries.filter((day) => day.status !== 'empty').length,
    streak,
  };
}

// What the latest reading is doing: `change` against the reading
// GLUCOSE_RIGHT_NOW.changeWindowMinutes earlier (null without one), and
// `since`, when the current low, in-range or high stretch began. Readings
// must be oldest first and end with the latest one.
export function summarizeRightNow(readings, { urgentLow = null } = {}) {
  const latest = readings.at(-1);
  if (!latest) return null;
  const latestTime = latest.timestamp.getTime();
  const tolerance = GLUCOSE_HISTORY.readingIntervalMinutes * MINUTE_MS;
  const target = latestTime - GLUCOSE_RIGHT_NOW.changeWindowMinutes * MINUTE_MS;
  const earlier = readings.findLast(
    (reading) => reading.timestamp.getTime() <= target + tolerance,
  );
  const change =
    earlier && earlier.timestamp.getTime() >= target - tolerance
      ? latest.value - earlier.value
      : null;

  const maxGap = GLUCOSE_FRESHNESS.staleAfterMinutes * MINUTE_MS;
  const stateId = glucoseStateFor(latest.value, { urgentLow }).id;
  let since = latest.timestamp;
  for (let index = readings.length - 2; index >= 0; index -= 1) {
    const reading = readings[index];
    if (since.getTime() - reading.timestamp.getTime() > maxGap) break;
    if (glucoseStateFor(reading.value, { urgentLow }).id !== stateId) break;
    since = reading.timestamp;
  }

  return {
    change,
    since,
    stretchMinutes: Math.round((latestTime - since.getTime()) / MINUTE_MS),
  };
}

// Facts for the Patterns card, each with the window and numbers behind it, so
// every line can show its receipts. A later LLM step may phrase or rank these
// facts, never add its own. `allReadings` is the merged glucose history,
// `boluses` the Nightscout boluses, and `pumpSyncedAt` the newest pump event:
// pump data reaches Nightscout late, so nothing after it is judged. Today's
// facts come lows first, then possible forgotten boluses, then the bolus
// check; `lately` holds the day part that most missed its
// goal over the last two weeks, with what lay behind its highs, the
// between-meals basal check when it found lows or drifting up, and how meals
// given as extended boluses differ from other meals, and which bolus setting
// meal or correction boluses point to.
export function summarizePatterns(
  allReadings,
  boluses,
  { now = new Date(), pumpSyncedAt = null, stops = [], settings = null } = {},
) {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const readings = allReadings.filter(
    ({ timestamp }) => timestamp >= dayStart && timestamp <= now,
  );
  const todayBoluses = boluses.filter(
    (bolus) => new Date(bolus.created_at) >= dayStart,
  );

  const facts = [];
  const outcomes = bolusOutcomes(readings, todayBoluses);
  if (outcomes.length) {
    const wentLow = outcomes.filter((outcome) => outcome.wentLow).length;
    const count = (state) =>
      outcomes.filter((outcome) => !outcome.wentLow && outcome.state === state)
        .length;
    facts.push({
      id: 'boluses-today',
      kind: 'bolus-outcomes',
      priority: wentLow ? 0 : 2,
      window: {
        start: outcomes[0].time,
        end: new Date(
          outcomes.at(-1).time.getTime() +
            PATTERN_BOLUS_WINDOW_MINUTES * MINUTE_MS,
        ),
      },
      sampleSize: outcomes.length,
      values: {
        wentLow,
        backInRange: count(GLUCOSE_STATES.inRange),
        stillHigh: count(GLUCOSE_STATES.high),
        withCarbs: outcomes.every(({ bolus }) => Number(bolus.carbs) > 0),
        times: outcomes.map(({ time }) => time),
      },
    });
  }
  const contextMs = PATTERN_RISE_CONTEXT_MINUTES * MINUTE_MS;
  for (const rise of detectUnloggedRises(readings, boluses, pumpSyncedAt))
    facts.push({
      id: `rise-${rise.start.getTime()}`,
      kind: 'unlogged-rise',
      priority: 1,
      window: { start: rise.start, end: rise.end },
      sampleSize: 1,
      values: {
        from: rise.from,
        to: rise.to,
        curve: readings
          .filter(
            ({ timestamp }) =>
              timestamp >= rise.start.getTime() - contextMs &&
              timestamp <= rise.end.getTime() + contextMs,
          )
          .map(({ value }) => value),
      },
    });

  const basal = detectBasalPattern(
    allReadings,
    boluses,
    now,
    pumpSyncedAt,
    stops,
  );
  const recentStart = new Date(dayStart);
  recentStart.setDate(recentStart.getDate() - (PATTERN_DAY_PARTS.days - 1));
  const recent = allReadings.filter(
    ({ timestamp }) => timestamp >= recentStart && timestamp <= now,
  );
  const missedParts = detectTimeOfDayPatterns(
    recent,
    PATTERN_DAY_PARTS.days,
  ).filter(({ partId }) => !PATTERN_DAY_PARTS.skipParts.includes(partId));
  // Every part that misses the same goal as the worst one, in day order
  const dayParts = GLUCOSE_DAY_PARTS.flatMap(({ id }) =>
    missedParts.filter(
      ({ partId, direction }) =>
        partId === id && direction === missedParts[0].direction,
    ),
  );
  const dayPart = missedParts[0];
  const highCause =
    dayPart?.direction === 'high'
      ? detectHighCause(allReadings, boluses, {
          partIds: dayParts.map(({ partId }) => partId),
          days: PATTERN_DAY_PARTS.days,
          end: now,
          pumpSyncedAt,
          stops,
        })
      : null;
  const extendedMeals = detectExtendedMealPattern(
    allReadings,
    boluses,
    now,
    pumpSyncedAt,
  );
  const bolusSettings = detectBolusSettings(allReadings, boluses, {
    end: now,
    pumpSyncedAt,
    settings,
  });
  const settingLines = (bolusSettings?.groups ?? [])
    .filter(({ direction }) => ['low', 'high'].includes(direction))
    .map((values) => ({
      id: `bolus-setting-${values.setting}-${values.segment?.start ?? 'day'}`,
      kind: 'bolus-setting',
      window: { days: values.days },
      sampleSize: values.boluses,
      values,
    }));

  return {
    today: facts
      .sort(
        (a, b) =>
          a.priority - b.priority ||
          b.window.start.getTime() - a.window.start.getTime(),
      )
      .slice(0, PATTERNS_MAX_TODAY),
    // The day parts that miss a goal, then the basal check when it found
    // lows or drifting up; steady stretches need no line.
    lately: [
      dayPart && {
        id: `day-part-${dayPart.direction}`,
        kind: 'day-part',
        window: { days: dayPart.window },
        sampleSize: dayParts.reduce((sum, part) => sum + part.sampleSize, 0),
        values: {
          direction: dayPart.direction,
          goalPercent: dayPart.goalPercent,
          parts: dayParts,
          cause: highCause,
          hourly: hourlyShares(recent, GLUCOSE_STATES[dayPart.direction]),
        },
      },
      ['low', 'high'].includes(basal?.direction) && {
        id: 'basal',
        kind: 'basal-check',
        window: { days: basal.days },
        sampleSize: basal.windows,
        values: basal,
      },
      extendedMeals && {
        id: 'extended-meals',
        kind: 'extended-meals',
        window: { days: extendedMeals.days },
        sampleSize: extendedMeals.extended.meals + extendedMeals.other.meals,
        values: extendedMeals,
      },
      ...settingLines,
    ].filter(Boolean),
    pumpSyncedAt,
  };
}
