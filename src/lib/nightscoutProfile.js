import { getNightscoutProfile } from './nightscoutApi.js';

/**
 * Resolves the active profile store (basal schedule, DIA, timezone) from the
 * most recent Nightscout profile doc, or null when it is unavailable.
 */
export async function getActiveProfileStore() {
  try {
    const records = await getNightscoutProfile();
    const current = records[0];
    return current?.store?.[current?.defaultProfile] ?? null;
  } catch {
    return null;
  }
}

export function diaFromProfileStore(profileStore, fallbackHours) {
  const dia = Number(profileStore?.dia);
  return Number.isFinite(dia) && dia > 0 ? dia : fallbackHours;
}

function secondsIntoDay(time, timeZone) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    }).formatToParts(new Date(time));
  } catch {
    parts = new Intl.DateTimeFormat('en-US', {
      hourCycle: 'h23',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    }).formatToParts(new Date(time));
  }
  const part = (type) => Number(parts.find((p) => p.type === type)?.value);
  return part('hour') * 3600 + part('minute') * 60 + part('second');
}

function entrySeconds(entry) {
  const seconds = Number(entry.timeAsSeconds);
  if (Number.isFinite(seconds)) return seconds;
  const [hours, minutes] = String(entry.time ?? '')
    .split(':')
    .map(Number);
  return hours * 3600 + minutes * 60;
}

/** Scheduled (Personal Profile) basal rate in u/hr at `time`, or null. */
export function scheduledBasalRate(profileStore, time) {
  const schedule = profileStore?.basal;
  if (!Array.isArray(schedule) || schedule.length === 0) return null;
  const seconds = secondsIntoDay(time, profileStore.timezone);
  const active = schedule
    .map((entry) => ({
      seconds: entrySeconds(entry),
      rate: Number(entry.value),
    }))
    .filter((entry) => Number.isFinite(entry.seconds))
    .sort((a, b) => a.seconds - b.seconds)
    .findLast((entry) => entry.seconds <= seconds);
  return active && Number.isFinite(active.rate) && active.rate > 0
    ? active.rate
    : null;
}
