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
