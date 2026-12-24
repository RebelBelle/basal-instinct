import {
  AUTOMATIC_PAUSE,
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_STOP,
  INSULIN_STOP_EVENT_TYPES as TYPES,
} from '../config/insulin.js';

const MINUTE_MS = 60_000;
const timeOf = (treatment) => Date.parse(treatment.created_at);

function fillKind(treatment) {
  if (treatment.eventType === TYPES.cartridge) return 'cartridge';
  if (treatment.eventType === TYPES.cannula) return 'cannula';
  if (
    treatment.eventType === TYPES.note &&
    String(treatment.reason).startsWith(TYPES.tubingReason)
  )
    return 'tubing';
  return null;
}

// Units from tconnectsync's reason text, such as "Cartridge Filled (180u filled)"
function fillUnits(reason) {
  const units = Number(/\(([\d.]+)u/.exec(reason ?? '')?.[1]);
  return Number.isFinite(units) ? units : null;
}

function alarmLabel(alarm) {
  const name = String(alarm?.reason ?? '');
  return INSULIN_STOP.alarms.find(({ match }) => name.includes(match))?.label;
}

// Each stop from a Basal Suspension to the next Basal Resume (end null while
// still stopped), with why it stopped and what was filled during it.
export function insulinStops(treatments) {
  const near = INSULIN_STOP.matchMinutes * MINUTE_MS;
  const sorted = [...treatments].sort((a, b) => timeOf(a) - timeOf(b));
  const resumes = sorted
    .filter((t) => t.eventType === TYPES.resume)
    .map(timeOf);
  const fills = sorted.filter(fillKind);
  const alarms = sorted.filter((t) => t.eventType === TYPES.alarm);

  return sorted
    .filter((t) => t.eventType === TYPES.suspension)
    .map((suspension) => {
      const start = timeOf(suspension);
      const end = resumes.find((time) => time > start) ?? null;
      const during = fills
        .filter((fill) => {
          const time = timeOf(fill);
          return (
            time >= start && time <= (end === null ? Infinity : end + near)
          );
        })
        .map((fill) => ({
          kind: fillKind(fill),
          units: fillUnits(fill.reason),
        }));
      const reason = String(suspension.reason ?? '');
      const alarm = alarms.find(
        (event) => Math.abs(timeOf(event) - start) <= near,
      );
      const { reasons } = INSULIN_STOP;
      const cause = during.length
        ? 'cartridge'
        : reason.includes(reasons.alarm)
          ? 'alarm'
          : reason.includes(reasons.fault)
            ? 'fault'
            : reason.includes(reasons.lowSuspend)
              ? 'lowSuspend'
              : null;
      return {
        start,
        end,
        cause,
        alarm: cause === 'alarm' ? (alarmLabel(alarm) ?? null) : null,
        fills: during,
      };
    });
}

export function insulinStopAt(stops, time) {
  return (
    stops.find(
      ({ start, end }) => time >= start && (end === null || time < end),
    ) ?? null
  );
}

// Runs of basal at 0 set by the pump, as { start, end } in ms.
export function automaticPauses(treatments) {
  const pauses = [];
  let current = null;
  for (const entry of treatments
    .filter((t) => t.eventType === INSULIN_BASAL_EVENT_TYPE)
    .sort((a, b) => timeOf(a) - timeOf(b))) {
    if (entry.reason !== AUTOMATIC_PAUSE.reason || Number(entry.rate) !== 0) {
      current = null;
      continue;
    }
    const start = timeOf(entry);
    const end = start + (Number(entry.duration) || 0) * MINUTE_MS;
    if (current && start - current.end <= AUTOMATIC_PAUSE.maxGapMs) {
      current.end = Math.max(current.end, end);
    } else {
      current = { start, end };
      pauses.push(current);
    }
  }
  return pauses;
}
