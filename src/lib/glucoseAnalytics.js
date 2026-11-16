import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_HISTORY,
  GLUCOSE_TARGET,
  glucoseManagementIndicator,
} from '../config/glucose.js';
import {
  detectBolusPatterns,
  detectTimeOfDayPatterns,
} from './detectPatterns.js';

const DAY_MS = 24 * 60 * 60 * 1000;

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

export function summarizeDayParts(allReadings, now = new Date()) {
  const latestDay =
    allReadings.at(-1)?.timestamp.toDateString() ?? now.toDateString();
  const isToday = latestDay === now.toDateString();

  return GLUCOSE_DAY_PARTS.map((period) => {
    const isUpcoming = isToday && now.getHours() < period.startHour;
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

    return {
      ...period,
      readingCount: readings.length,
      inRange: readings.length ? inRangeCount / readings.length : null,
      status: isUpcoming ? 'upcoming' : readings.length ? 'available' : 'empty',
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
