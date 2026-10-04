import { GLUCOSE_DAY_PARTS, GLUCOSE_TARGET } from '../config/glucose.js';

export function summarizeDay(allReadings) {
  if (!allReadings.length) return null;
  const latest = allReadings.at(-1);
  const latestDay = latest.timestamp.toDateString();
  const readings = allReadings.filter(
    (reading) => reading.timestamp.toDateString() === latestDay,
  );
  const values = readings.map((reading) => reading.value);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const inRange =
    values.filter(
      (value) => value >= GLUCOSE_TARGET.low && value <= GLUCOSE_TARGET.high,
    ).length / values.length;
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
    inRange,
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
