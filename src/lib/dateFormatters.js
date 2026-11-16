const CLOCK_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const HOUR_FORMATTER = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
const LONG_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function formatClockTime(date, { showMinutes = true } = {}) {
  return (showMinutes ? CLOCK_TIME_FORMATTER : HOUR_FORMATTER).format(date);
}

export function formatTime(date) {
  return formatClockTime(date);
}

export function formatLongDate(date) {
  return LONG_DATE_FORMATTER.format(date);
}

const RELATIVE_TIME_FORMATTER = new Intl.RelativeTimeFormat(undefined, {
  numeric: 'auto',
  style: 'short',
});

// Minutes under an hour, then whole hours, so a reading from last night
// reads "7 hr. ago" instead of "420 min. ago".
export function formatAgeMinutes(minutes) {
  return minutes < 60
    ? RELATIVE_TIME_FORMATTER.format(-minutes, 'minute')
    : RELATIVE_TIME_FORMATTER.format(-Math.floor(minutes / 60), 'hour');
}

const DURATION_FORMATTER = new Intl.DurationFormat(undefined, {
  style: 'narrow',
});
// Zero would otherwise format as an empty string.
const ZERO_DURATION_FORMATTER = new Intl.DurationFormat(undefined, {
  style: 'narrow',
  minutesDisplay: 'always',
});

// A span of whole minutes as hours and minutes, e.g. "1h 50m" in English.
export function formatDurationMinutes(minutes) {
  const duration = { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
  return (minutes ? DURATION_FORMATTER : ZERO_DURATION_FORMATTER).format(
    duration,
  );
}
