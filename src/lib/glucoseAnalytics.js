import {
  GLUCOSE_DAY_PART_MIN_MINUTES,
  GLUCOSE_DAY_PARTS,
  GLUCOSE_FRESHNESS,
  GLUCOSE_HISTORY,
  GLUCOSE_RIGHT_NOW,
  GLUCOSE_TARGET,
  GLUCOSE_TIME_IN_RANGE_GOAL,
  glucoseManagementIndicator,
  glucoseStateFor,
  STEADY_DAYS,
} from '../config/glucose.js';
import {
  detectBolusPatterns,
  detectTimeOfDayPatterns,
} from './detectPatterns.js';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Share of values below, inside and above the target range.
function rangeShares(values) {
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

// The part of the day with the lowest share in range, or null without readings.
function toughestDayPart(readings) {
  const parts = GLUCOSE_DAY_PARTS.flatMap((part) => {
    const values = readings
      .filter(({ timestamp }) => {
        const hour = timestamp.getHours();
        return hour >= part.startHour && hour < part.endHour;
      })
      .map(({ value }) => value);
    return values.length ? { id: part.id, ...rangeShares(values) } : [];
  });
  if (!parts.length) return null;
  return parts.reduce((lowest, part) =>
    part.inRange < lowest.inRange ? part : lowest,
  ).id;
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
    const inRangeCount = readings.filter(
      ({ value }) =>
        value >= GLUCOSE_TARGET.low && value <= GLUCOSE_TARGET.high,
    ).length;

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
      inRange: readings.length ? inRangeCount / readings.length : null,
      status,
    };
  });
}

// Rolling summary of the last `days`, ending at `end`. Sensor wear compares
// readings received with readings a sensor would send. `historyStart` is when
// the user's history begins, if known; days covered count from it, so a
// sensor gap at the start of the window lowers sensor wear rather than
// looking like history that only just began. `treatments` are Nightscout
// boluses, used only for pattern detection.
export function summarizeHistory(
  allReadings,
  end,
  days,
  historyStart = null,
  treatments = [],
) {
  const { minSensorWear, readingIntervalMinutes } = GLUCOSE_HISTORY;
  const start = end.getTime() - days * DAY_MS;
  const readings = allReadings.filter((reading) => {
    const time = reading.timestamp.getTime();
    return time > start && time <= end.getTime();
  });
  if (!readings.length) return null;
  const boluses = treatments.filter((treatment) => {
    const time = new Date(treatment.created_at).getTime();
    return time > start && time <= end.getTime();
  });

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
    daysCovered,
    readingCount: readings.length,
    ...rangeShares(values),
    average,
    gmi: glucoseManagementIndicator(average),
    sensorWear,
    enoughData: daysCovered >= days && sensorWear >= minSensorWear,
    timeOfDayPatterns: detectTimeOfDayPatterns(readings, days),
    toughestPartId: toughestDayPart(readings),
    bolusPattern: detectBolusPatterns(readings, boluses, days),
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
  treatments = [],
) {
  const firstTime = Math.min(
    historyStart?.getTime() ?? Infinity,
    allReadings[0]?.timestamp.getTime() ?? Infinity,
  );
  const historyDays = Number.isFinite(firstTime)
    ? Math.ceil((end.getTime() - firstTime) / DAY_MS)
    : 0;

  return GLUCOSE_HISTORY.periods.map((days) => {
    const summary = summarizeHistory(
      allReadings,
      end,
      days,
      historyStart,
      treatments,
    );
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
