const DEXCOM_DATE_PATTERN = /Date\((\d+)(?:[+-]\d{4})?\)/;

export function dexcomShareTimestamp(reading) {
  const rawDate = reading.json?.DT;
  const match =
    typeof rawDate === 'string' ? rawDate.match(DEXCOM_DATE_PATTERN) : null;
  const timestamp = match ? new Date(Number(match[1])) : reading.datetime;

  if (!(timestamp instanceof Date) || Number.isNaN(timestamp.getTime())) {
    throw new Error('Dexcom Share returned an invalid reading timestamp.');
  }

  return timestamp;
}
