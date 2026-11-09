import { getNightscoutProfile } from './nightscoutApi.js';

const startDateOf = (record) =>
  new Date(record.startDate ?? record.created_at).getTime();

/**
 * Loads Nightscout profile docs, newest first. tconnectsync adds a doc each
 * time the pump's active profile or its settings change, with the active pump
 * profile as `defaultProfile`. Returns [] when Nightscout is unavailable.
 */
export async function getProfileHistory() {
  try {
    const records = await getNightscoutProfile();
    return records
      .filter((record) => Number.isFinite(startDateOf(record)))
      .sort((a, b) => startDateOf(b) - startDateOf(a));
  } catch {
    return [];
  }
}

/**
 * Profile store (basal schedule, DIA, timezone) in effect at `time`, given
 * newest-first profile docs. Times before the first doc use the oldest one.
 * tconnectsync dates a doc when it syncs, so a switch may appear a few
 * minutes after it happened on the pump.
 */
export function profileStoreAt(profiles, time) {
  const record =
    profiles.find((candidate) => startDateOf(candidate) <= time) ??
    profiles.at(-1);
  return record?.store?.[record?.defaultProfile] ?? null;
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
