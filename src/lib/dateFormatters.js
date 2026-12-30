const CLOCK_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const HOUR_FORMATTER = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
const CALENDAR_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const LONG_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function formatClockTime(date, { showMinutes = true } = {}) {
  return (showMinutes ? CLOCK_TIME_FORMATTER : HOUR_FORMATTER).format(date);
}

// A whole clock hour, such as "5 PM", formatted for the user's locale.
export function formatHour(hour) {
  return HOUR_FORMATTER.format(new Date(2000, 0, 1, hour));
}

// "5 PM" or "5:30 PM"
export function formatTimeOfDay(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return formatClockTime(new Date(2000, 0, 1, hours, minutes), {
    showMinutes: minutes !== 0,
  });
}

export function formatTime(date) {
  return formatClockTime(date);
}

// Hours as the chart's range switch writes them, such as "3h"
export function formatShortHours(hours) {
  return `${hours}h`;
}

// Spaced like Intl's date ranges, which would add dates to a range ending at
// midnight
export function formatTimeRange(from, to) {
  return `${from} – ${to}`;
}

// A date with its year, such as "November 22, 2026".
export function formatCalendarDate(date) {
  return CALENDAR_DATE_FORMATTER.format(date);
}

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

// A short date or date range without the year, such as "May 3" or
// "May 3 – 9".
export function formatMonthDay(start, end = start) {
  return start.toDateString() === end.toDateString()
    ? MONTH_DAY_FORMATTER.format(start)
    : MONTH_DAY_FORMATTER.formatRange(start, end);
}

export function formatLongDate(date) {
  return LONG_DATE_FORMATTER.format(date);
}

const RELATIVE_TIME_FORMATTER = new Intl.RelativeTimeFormat(undefined, {
  numeric: 'auto',
  style: 'short',
});

// The short style abbreviates units with a period ("3 min. ago" in
// English); the app writes them without one.
const dropAbbreviationPeriods = (text) =>
  text.replace(/(\p{L})\.(?=\s|$)/gu, '$1');

// Minutes under an hour, then whole hours, so a reading from last night
// reads "7 hr ago" instead of "420 min ago".
export function formatAgeMinutes(minutes) {
  return dropAbbreviationPeriods(
    minutes < 60
      ? RELATIVE_TIME_FORMATTER.format(-minutes, 'minute')
      : RELATIVE_TIME_FORMATTER.format(-Math.floor(minutes / 60), 'hour'),
  );
}

const WEEKDAY_FORMATTERS = Object.freeze({
  short: new Intl.DateTimeFormat(undefined, { weekday: 'short' }),
  long: new Intl.DateTimeFormat(undefined, { weekday: 'long' }),
});

export function formatWeekday(date, { long = false } = {}) {
  return WEEKDAY_FORMATTERS[long ? 'long' : 'short'].format(date);
}

const SPAN_FORMATTERS = Object.freeze({
  minute: new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'short',
  }),
  hour: new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: 'hour',
    unitDisplay: 'short',
  }),
});

// A span of minutes in the same units as formatAgeMinutes: minutes under an
// hour, then whole hours, e.g. "20 min" or "17 hr" in English. `withMinutes`
// keeps the leftover minutes after the hours, e.g. "13 hr 50 min".
export function formatSpanMinutes(minutes, { withMinutes = false } = {}) {
  if (minutes < 60) return SPAN_FORMATTERS.minute.format(minutes);
  const hours = SPAN_FORMATTERS.hour.format(Math.floor(minutes / 60));
  const rest = minutes % 60;
  // Each number stays on one line with its unit, so a narrow column wraps
  // between hours and minutes, never inside "55 min".
  const keepTogether = (text) => text.replace(/\s/g, '\u00a0');
  return withMinutes && rest
    ? `${keepTogether(hours)} ${keepTogether(SPAN_FORMATTERS.minute.format(rest))}`
    : hours;
}

const LIST_FORMATTER = new Intl.ListFormat(undefined, {
  style: 'long',
  type: 'conjunction',
});

// Words as one list, such as "basal rate, carb ratio and correction factor".
export function formatList(items) {
  return LIST_FORMATTER.format(items);
}

// Clock times as one list, such as "8:05 AM, 12:30 PM and 6:10 PM".
export function formatTimeList(dates) {
  return LIST_FORMATTER.format(dates.map(formatTime));
}
