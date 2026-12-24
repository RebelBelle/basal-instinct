import { INSULIN_STOP, INSULIN_UNIT } from '../config/insulin.js';
import { PUMP_CHANGE } from '../config/pumpChanges.js';
import {
  PUMP_SETTINGS_DIA,
  PUMP_SETTINGS_SCHEDULES,
} from '../config/pumpSettings.js';
import { formatTimeOfDay } from './dateFormatters.js';
import { formatInsulinUnits } from './insulinFormatters.js';
import { fillKind, fillUnits } from './insulinStops.js';

const MINUTE_MS = 60_000;
const NUMBER = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

// Records in time order, split wherever they are more than groupMinutes apart
function groupByTime(treatments) {
  const groups = [];
  let last = -Infinity;
  for (const treatment of [...treatments].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
  )) {
    const time = Date.parse(treatment.created_at);
    if (time - last > PUMP_CHANGE.groupMinutes * MINUTE_MS) groups.push([]);
    groups.at(-1).push(treatment);
    last = time;
  }
  return groups;
}

function fillChange(fills) {
  const kinds = fills.map(fillKind);
  // A site can be changed alone, but a new cartridge always fills the tubing.
  const kind = kinds.every((fill) => fill === 'cannula') ? 'site' : 'cartridge';
  return {
    time: Date.parse(fills[0].created_at),
    kind,
    details: fills.map((fill, index) => {
      const units = fillUnits(fill.reason);
      const label = INSULIN_STOP.fills[kinds[index]];
      return units === null
        ? label
        : `${label} ${formatInsulinUnits(units)} ${INSULIN_UNIT}`;
    }),
  };
}

function settingsDetails(changes) {
  const lines = [];
  if (changes.profile) {
    const { from, to } = changes.profile;
    lines.push(`${PUMP_CHANGE.profileLabel}: ${from} → ${to}`);
  }
  if (changes.dia) {
    const { from, to } = changes.dia;
    lines.push(
      `${PUMP_SETTINGS_DIA.label}: ${from} → ${to} ${PUMP_SETTINGS_DIA.unit}`,
    );
  }
  for (const name of PUMP_CHANGE.schedules) {
    const { label, unit } = PUMP_SETTINGS_SCHEDULES[name];
    for (const { seconds, from, to } of changes[name] ?? []) {
      const [before, after] = [from, to].map((value) =>
        value === null ? '–' : NUMBER.format(value),
      );
      lines.push(
        `${label} ${formatTimeOfDay(seconds)}: ${before} → ${after} ${unit}`,
      );
    }
  }
  const hidden = lines.length - PUMP_CHANGE.maxDetails;
  return hidden > 1
    ? [...lines.slice(0, PUMP_CHANGE.maxDetails), PUMP_CHANGE.more(hidden)]
    : lines;
}

// Every change as { time, kind, details }, oldest first. `settingsChanges`
// come from settingsHistory.
export function pumpChanges(treatments, settingsChanges = []) {
  const fills = groupByTime(treatments.filter(fillKind)).map(fillChange);
  const sensors = groupByTime(
    treatments.filter((t) => t.eventType === PUMP_CHANGE.sensorStartEventType),
  ).map(([start]) => ({
    time: Date.parse(start.created_at),
    kind: 'sensor',
    details: [],
  }));
  const settings = settingsChanges
    .map(({ time, changes }) => ({
      time: time.getTime(),
      kind: 'settings',
      details: settingsDetails(changes),
    }))
    .filter((change) => change.details.length);
  return [...fills, ...sensors, ...settings].sort((a, b) => a.time - b.time);
}

// Chart points with each change attached to the reading closest to it, as
// `changes`. A change with no reading near it, such as during a sensor's
// warmup, gets a point of its own without a glucose value.
export function addChanges(points, changes) {
  const result = points.map((point) => ({ ...point }));
  for (const change of changes) {
    let target;
    let distance = PUMP_CHANGE.snapMinutes * MINUTE_MS;
    for (const point of result) {
      const gap = Math.abs(point.timestamp.getTime() - change.time);
      if (gap <= distance) {
        target = point;
        distance = gap;
      }
    }
    if (!target) {
      target = { timestamp: new Date(change.time) };
      result.push(target);
    }
    target.changes = [...(target.changes ?? []), change];
  }
  return result.sort((a, b) => a.timestamp - b.timestamp);
}
