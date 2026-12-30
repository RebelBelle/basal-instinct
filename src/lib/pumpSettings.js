import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_HISTORY,
  GLUCOSE_TIME_OUT_OF_RANGE_GOALS,
  mgDlToMmolL,
} from '../config/glucose.js';
import {
  PUMP_SETTINGS_COMPARE,
  PUMP_SETTINGS_OUTCOME,
  PUMP_SETTINGS_SCHEDULES,
  PUMP_SETTINGS_UPLOADER,
} from '../config/pumpSettings.js';
import { rangeShares, summarizeHistory } from './glucoseAnalytics.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_SECONDS = 24 * 60 * 60;

const startTimeOf = (record) =>
  new Date(record.startDate ?? record.created_at).getTime();

function entrySeconds(entry) {
  const seconds = Number(entry.timeAsSeconds);
  if (Number.isFinite(seconds)) return seconds;
  const [hours, minutes] = String(entry.time ?? '')
    .split(':')
    .map(Number);
  return hours * 3600 + minutes * 60;
}

// A schedule as [{ seconds, value }], sorted by time of day, with glucose
// values in mmol/L.
function readSchedule(entries, { glucose, mgDl }) {
  if (!Array.isArray(entries)) return [];
  return entries
    .map((entry) => {
      const value = Number(entry.value);
      return {
        seconds: entrySeconds(entry),
        value: glucose && mgDl ? mgDlToMmolL(value) : value,
      };
    })
    .filter(
      (entry) => Number.isFinite(entry.seconds) && Number.isFinite(entry.value),
    )
    .sort((a, b) => a.seconds - b.seconds);
}

/**
 * The active pump profile's settings in a Nightscout profile doc, or null:
 * time, profile name, insulin duration (hours) and one schedule per
 * PUMP_SETTINGS_SCHEDULES setting.
 */
export function settingsSnapshot(record) {
  const time = startTimeOf(record);
  const store = record?.store?.[record?.defaultProfile];
  if (!Number.isFinite(time) || !store) return null;
  const mgDl = String(store.units ?? record.units ?? '')
    .toLowerCase()
    .startsWith('mg');
  const schedules = Object.fromEntries(
    Object.entries(PUMP_SETTINGS_SCHEDULES).map(([name, { key, glucose }]) => [
      name,
      readSchedule(store[key], { glucose, mgDl }),
    ]),
  );
  const dia = Number(store.dia);
  return {
    time: new Date(time),
    profileName: record.defaultProfile,
    dia: Number.isFinite(dia) ? dia : null,
    schedules,
  };
}

const valueAt = (schedule, seconds) =>
  schedule.findLast((entry) => entry.seconds <= seconds)?.value ??
  schedule.at(-1)?.value ??
  null;

// Times of day where a schedule's value differs, as { seconds, from, to }.
// A new segment with the same value as before isn't a change.
function scheduleChanges(before, after) {
  const times = [
    ...new Set([...before, ...after].map((entry) => entry.seconds)),
  ].sort((a, b) => a - b);
  return times
    .map((seconds) => ({
      seconds,
      from: valueAt(before, seconds),
      to: valueAt(after, seconds),
    }))
    .filter(({ from, to }) => from !== to);
}

/**
 * What changed from one settings snapshot to the next: the profile switch,
 * if any, insulin duration, and each schedule's changed times of day.
 * Returns null when nothing changed.
 */
export function diffSettings(before, after) {
  const changes = {};
  if (before.profileName !== after.profileName) {
    changes.profile = { from: before.profileName, to: after.profileName };
  }
  if (before.dia !== after.dia) {
    changes.dia = { from: before.dia, to: after.dia };
  }
  for (const name of Object.keys(PUMP_SETTINGS_SCHEDULES)) {
    const changed = scheduleChanges(
      before.schedules[name],
      after.schedules[name],
    );
    if (changed.length) changes[name] = changed;
  }
  return Object.keys(changes).length ? changes : null;
}

/**
 * Settings history from Nightscout profile docs in any order: the current
 * settings, the settings before the last change, and every change, oldest
 * first, as { time, changes, before, after } with the snapshots on either
 * side. Docs that repeat the settings before them are skipped.
 */
export function settingsHistory(profiles) {
  const fromPump = (record) =>
    String(record.enteredBy ?? '').includes(PUMP_SETTINGS_UPLOADER);
  // Nightscout's own placeholder profile isn't a pump setting, so once the
  // pump has uploaded a profile only pump uploads count.
  const records = profiles.some(fromPump)
    ? profiles.filter(fromPump)
    : profiles;
  const snapshots = records
    .map(settingsSnapshot)
    .filter(Boolean)
    .sort((a, b) => a.time - b.time);
  const changes = [];
  snapshots.slice(1).forEach((snapshot, index) => {
    const changed = diffSettings(snapshots[index], snapshot);
    if (changed)
      changes.push({
        time: snapshot.time,
        changes: changed,
        before: snapshots[index],
        after: snapshot,
      });
  });
  // The settings before the last change, so a value can be marked as
  // changed wherever it differs, not only where a segment starts.
  const lastChangeIndex = snapshots.findLastIndex(
    (snapshot) => snapshot.time === changes.at(-1)?.time,
  );
  return {
    current: snapshots.at(-1) ?? null,
    previous: lastChangeIndex > 0 ? snapshots[lastChangeIndex - 1] : null,
    changes,
  };
}

/**
 * Groups changes less than `minDays` apart, oldest first, as
 * { start, end, changes }. A group's span runs from its first change to its
 * last.
 */
export function groupChanges(changes, minDays = PUMP_SETTINGS_COMPARE.minDays) {
  const groups = [];
  for (const change of changes) {
    const last = groups.at(-1);
    if (last && change.time - last.end < minDays * DAY_MS) {
      last.end = change.time;
      last.changes.push(change);
    } else {
      groups.push({ start: change.time, end: change.time, changes: [change] });
    }
  }
  return groups;
}

// One side of a comparison: whole days between `start` and `end`, capped at
// the window, ending at `end` for before and starting at `start` for after.
function side(readings, start, end, { windowDays, minDays }, anchor) {
  const days = Math.min(Math.floor((end - start) / DAY_MS), windowDays);
  if (days < minDays) return { days, summary: null, status: 'too-short' };
  const windowEnd = anchor === 'end' ? end : new Date(start + days * DAY_MS);
  const summary = summarizeHistory(readings, new Date(windowEnd), days);
  if (!summary) return { days, summary: null, status: 'no-readings' };
  if (summary.sensorWear < GLUCOSE_HISTORY.minSensorWear) {
    return { days, summary: null, status: 'low-wear' };
  }
  return { days, summary, status: 'ready' };
}

/**
 * Before and after each change group, newest first. Before ends at the
 * group's first change and starts no earlier than the group before it ended;
 * after starts at the group's last change and ends no later than the next
 * group or `now`. Each side has a status: 'ready' with a summary, or
 * 'too-short', 'no-readings' or 'low-wear' with none. `historyStart` is when
 * glucose history begins, so a before side never reaches past it.
 */
export function compareSettingsChanges(
  groups,
  readings,
  { now = new Date(), historyStart = null } = {},
  options = PUMP_SETTINGS_COMPARE,
) {
  return groups
    .map((group, index) => {
      const previousEnd = groups[index - 1]?.end.getTime() ?? -Infinity;
      const historyTime = historyStart?.getTime() ?? -Infinity;
      const beforeStart = Math.max(previousEnd, historyTime);
      const start = group.start.getTime();
      const end = group.end.getTime();
      const afterEnd = groups[index + 1]?.start.getTime() ?? now.getTime();
      const before = side(
        readings,
        Number.isFinite(beforeStart)
          ? beforeStart
          : start - options.windowDays * DAY_MS,
        start,
        options,
        'end',
      );
      const after = side(readings, end, afterEnd, options, 'start');
      return {
        ...group,
        before,
        after,
        // After is still filling in: no later change cut it short.
        afterPending:
          after.status === 'too-short' && index === groups.length - 1,
      };
    })
    .reverse();
}

/**
 * Stretches of the day where a setting differs between two snapshots, as
 * { name, start, end, from, to } in seconds since midnight, oldest setting
 * first. Neighbouring stretches with the same values are joined.
 */
export function changedRanges(before, after) {
  const ranges = [];
  for (const name of Object.keys(PUMP_SETTINGS_SCHEDULES)) {
    const old = before.schedules[name];
    const now = after.schedules[name];
    const times = [
      ...new Set([0, ...old, ...now].map((entry) => entry.seconds ?? entry)),
    ].sort((a, b) => a - b);
    times.forEach((start, index) => {
      const end = times[index + 1] ?? DAY_SECONDS;
      const from = valueAt(old, start);
      const to = valueAt(now, start);
      if (from === to) return;
      const last = ranges.at(-1);
      if (
        last?.name === name &&
        last.end === start &&
        last.from === from &&
        last.to === to
      )
        last.end = end;
      else ranges.push({ name, start, end, from, to });
    });
  }
  return ranges;
}

// Day parts a set of changed stretches overlaps, or null when they cover
// every part, so the whole day is compared.
function touchedDayParts(ranges, wholeDay) {
  if (wholeDay) return null;
  const parts = GLUCOSE_DAY_PARTS.filter((part) =>
    ranges.some(
      ({ start, end }) =>
        start < part.endHour * 3600 && end > part.startHour * 3600,
    ),
  );
  return parts.length === GLUCOSE_DAY_PARTS.length ? null : parts;
}

// Shares in range and below for readings between `start` and `end` (ms),
// only in `parts` when given.
function sharesWithin(readings, start, end, parts) {
  const values = readings
    .filter(({ timestamp }) => {
      const time = timestamp.getTime();
      if (time <= start || time > end) return false;
      if (!parts) return true;
      const hour = timestamp.getHours();
      return parts.some(
        (part) => hour >= part.startHour && hour < part.endHour,
      );
    })
    .map(({ value }) => value);
  return values.length
    ? { ...rangeShares(values), readingCount: values.length }
    : null;
}

// The shares of each day in a window, null for a day without readings
const dailyShares = (readings, start, days, parts) =>
  Array.from({ length: days }, (_, day) =>
    sharesWithin(
      readings,
      start + day * DAY_MS,
      start + (day + 1) * DAY_MS,
      parts,
    ),
  );

// 'more-lows' when time below rose by `belowStep` and now misses its
// consensus goal, then 'better' or 'worse' when time in range moved by
// `inRangeStep`, otherwise 'same'.
function verdictFor(before, after, { belowStep, inRangeStep }) {
  if (
    after.below - before.below >= belowStep &&
    after.below >= GLUCOSE_TIME_OUT_OF_RANGE_GOALS.low
  )
    return 'more-lows';
  const change = after.inRange - before.inRange;
  if (change >= inRangeStep) return 'better';
  if (change <= -inRangeStep) return 'worse';
  return 'same';
}

/**
 * The outcome of the newest settings change (or group of close changes), or
 * null when there's none to show: no change yet, the change undid itself, or
 * it ended more than `showDays` after its after side filled. `status` is
 * 'collecting' while after has fewer than PUMP_SETTINGS_COMPARE.minDays,
 * 'unavailable' when either side can't be compared, or 'ready' with a
 * verdict. When the change touched only some parts of the day, glucose is
 * compared in those parts only.
 */
export function summarizeSettingsOutcome(
  history,
  readings,
  { now = new Date(), historyStart = null } = {},
) {
  const groups = groupChanges(history?.changes ?? []);
  const group = groups.at(-1);
  if (!group) return null;
  const { windowDays, minDays } = PUMP_SETTINGS_COMPARE;
  const shownUntil =
    group.end.getTime() +
    (windowDays + PUMP_SETTINGS_OUTCOME.showDays) * DAY_MS;
  if (now.getTime() > shownUntil) return null;

  const before = group.changes[0].before;
  const after = group.changes.at(-1).after;
  const ranges = changedRanges(before, after);
  const wholeDay =
    before.dia !== after.dia || before.profileName !== after.profileName;
  if (!ranges.length && !wholeDay) return null;
  const parts = touchedDayParts(ranges, wholeDay);

  const [comparison] = compareSettingsChanges(groups, readings, {
    now,
    historyStart,
  });
  const base = {
    id: `settings-${group.end.getTime()}`,
    kind: 'settings-outcome',
    window: { start: group.start, end: group.end },
    values: {
      changeCount: group.changes.length,
      ranges,
      dia:
        before.dia !== after.dia ? { from: before.dia, to: after.dia } : null,
      profile:
        before.profileName !== after.profileName
          ? { from: before.profileName, to: after.profileName }
          : null,
      parts,
    },
  };
  if (comparison.afterPending)
    return {
      ...base,
      status: 'collecting',
      sampleSize: 0,
      values: {
        ...base.values,
        daysSoFar: Math.max(comparison.after.days, 0),
        daysNeeded: minDays,
      },
    };
  if (
    comparison.before.status !== 'ready' ||
    comparison.after.status !== 'ready'
  )
    return { ...base, status: 'unavailable', sampleSize: 0 };

  const beforeEnd = group.start.getTime();
  const beforeStart = beforeEnd - comparison.before.days * DAY_MS;
  const afterStart = group.end.getTime();
  const afterEnd = afterStart + comparison.after.days * DAY_MS;
  const beforeShares = sharesWithin(readings, beforeStart, beforeEnd, parts);
  const afterShares = sharesWithin(readings, afterStart, afterEnd, parts);
  if (!beforeShares || !afterShares)
    return { ...base, status: 'unavailable', sampleSize: 0 };

  return {
    ...base,
    status: 'ready',
    verdict: verdictFor(beforeShares, afterShares, PUMP_SETTINGS_OUTCOME),
    sampleSize: beforeShares.readingCount + afterShares.readingCount,
    values: {
      ...base.values,
      before: {
        ...beforeShares,
        start: new Date(beforeStart),
        end: new Date(beforeEnd),
        days: comparison.before.days,
        sensorWear: comparison.before.summary.sensorWear,
        daily: dailyShares(
          readings,
          beforeStart,
          comparison.before.days,
          parts,
        ),
      },
      after: {
        ...afterShares,
        start: new Date(afterStart),
        end: new Date(afterEnd),
        days: comparison.after.days,
        sensorWear: comparison.after.summary.sensorWear,
        daily: dailyShares(readings, afterStart, comparison.after.days, parts),
      },
    },
  };
}
