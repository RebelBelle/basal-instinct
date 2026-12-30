import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../config/insulin.js';
import {
  automaticPauses,
  insulinStopAt,
  insulinStops,
} from './insulinStops.js';

const isAutomaticBolus = (t) => t.notes === INSULIN_AUTOMATIC_BOLUS_NOTE;
// The extended part of an extended bolus; see INSULIN_EXTENDED_BOLUS_NOTE.
export const isExtendedBolusPart = (t) =>
  t.notes === INSULIN_EXTENDED_BOLUS_NOTE && t.extendedStart !== undefined;
// The upfront part of an extended bolus.
export const isExtendedNowBolus = (t) =>
  t.notes === INSULIN_EXTENDED_BOLUS_NOTE && !isExtendedBolusPart(t);
const isManualBolus = (t) =>
  t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
  !isAutomaticBolus(t) &&
  t.notes !== INSULIN_EXTENDED_BOLUS_NOTE;

// When a bolus began, in ms: when it was requested, or when it finished without
// that. An extended bolus keeps its own times (see extendedNowBoluses).
export const bolusTime = (t) =>
  Date.parse(
    t.notes === INSULIN_EXTENDED_BOLUS_NOTE
      ? t.created_at
      : (t.bolusStartedAt ?? t.created_at),
  );

// The upfront dose can be stored on the extended treatment when Nightscout
// cannot keep two treatments with the same timestamp.
export function extendedNowBoluses(treatments) {
  const extendedParts = new Map();
  const nowParts = new Map();
  const unlinkedNowParts = [];

  for (const treatment of treatments) {
    if (isExtendedBolusPart(treatment) && treatment.extendedBolusId) {
      const parts = extendedParts.get(treatment.extendedBolusId) ?? [];
      parts.push(treatment);
      extendedParts.set(treatment.extendedBolusId, parts);
    }
    if (!isExtendedNowBolus(treatment)) continue;
    if (treatment.extendedBolusId)
      nowParts.set(treatment.extendedBolusId, treatment);
    else unlinkedNowParts.push(treatment);
  }

  const linked = [
    ...new Set([...extendedParts.keys(), ...nowParts.keys()]),
  ].map((bolusId) => {
    const parts = extendedParts.get(bolusId) ?? [];
    const active = parts.find((part) => part.extendedActive);
    const completed = parts.find((part) => !part.extendedActive);
    const nowPart = nowParts.get(bolusId);
    const metadata =
      [completed, active].find((part) => part?.extendedNowDelivered != null) ??
      active ??
      completed;
    const separateInsulin = Number(nowPart?.insulin);
    const insulin =
      Number.isFinite(separateInsulin) && separateInsulin > 0
        ? separateInsulin
        : Number(metadata?.extendedNowDelivered);
    const timestamp =
      Number.isFinite(separateInsulin) && separateInsulin > 0
        ? Date.parse(nowPart.created_at)
        : Date.parse(
            metadata?.extendedNowAt ??
              active?.created_at ??
              metadata?.created_at,
          );
    const markerTimeSource =
      metadata?.bolusStartedAt ??
      nowPart?.bolusStartedAt ??
      nowPart?.created_at ??
      metadata?.extendedStart;
    const markerTime =
      markerTimeSource == null ? timestamp : Date.parse(markerTimeSource);
    return { bolusId, insulin, markerTime, timestamp };
  });
  const unlinked = unlinkedNowParts.map((treatment) => ({
    insulin: Number(treatment.insulin),
    markerTime: Date.parse(treatment.bolusStartedAt ?? treatment.created_at),
    timestamp: Date.parse(treatment.created_at),
  }));

  return [...linked, ...unlinked].filter(
    (bolus) =>
      Number.isFinite(bolus.insulin) &&
      bolus.insulin > 0 &&
      Number.isFinite(bolus.markerTime) &&
      Number.isFinite(bolus.timestamp),
  );
}

// Extended parts as { insulin, requested, start, end, active }, times in ms.
// Active records describe the planned delivery; prefer the completed record
// when both versions of the same pump bolus are available.
export function extendedBoluses(treatments) {
  const nowById = new Map(
    extendedNowBoluses(treatments)
      .filter((bolus) => bolus.bolusId)
      .map((bolus) => [bolus.bolusId, bolus]),
  );
  const completedIds = new Set(
    treatments
      .filter((t) => isExtendedBolusPart(t) && !t.extendedActive)
      .map((t) => t.extendedBolusId)
      .filter(Boolean),
  );
  const activeIds = new Set();
  return treatments
    .filter((t) => {
      if (!isExtendedBolusPart(t)) return false;
      if (!t.extendedActive || !t.extendedBolusId) return true;
      if (
        completedIds.has(t.extendedBolusId) ||
        activeIds.has(t.extendedBolusId)
      )
        return false;
      activeIds.add(t.extendedBolusId);
      return true;
    })
    .map((t) => ({
      active: t.extendedActive === true,
      bolusId: t.extendedBolusId ?? null,
      end: t.extendedActive
        ? Date.parse(t.extendedEnd)
        : new Date(t.created_at).getTime(),
      insulin: Number(t.extendedActive ? t.extendedRequested : t.insulin),
      requested:
        t.extendedRequested == null ? null : Number(t.extendedRequested),
      start: t.extendedStart ? Date.parse(t.extendedStart) : null,
      bolusStart:
        nowById.get(t.extendedBolusId)?.markerTime ??
        Date.parse(t.bolusStartedAt ?? t.extendedStart),
      now: nowById.get(t.extendedBolusId)?.insulin ?? null,
    }))
    .filter(
      (bolus) =>
        !bolus.active ||
        (Number.isFinite(bolus.start) &&
          Number.isFinite(bolus.end) &&
          bolus.end > bolus.start &&
          Number.isFinite(bolus.insulin) &&
          bolus.insulin > 0),
    );
}

export function extendedBolusDeliveredAt(bolus, time) {
  if (!bolus.active) return bolus.insulin;
  const fraction = Math.min(
    1,
    Math.max(0, (time - bolus.start) / (bolus.end - bolus.start)),
  );
  return bolus.insulin * fraction;
}

const totalInsulin = (list) =>
  list.length ? list.reduce((sum, t) => sum + Number(t.insulin), 0) : null;

export function mergeTreatments(chartPoints, treatments) {
  const basals = treatments.filter(
    (t) => t.eventType === INSULIN_BASAL_EVENT_TYPE,
  );
  const stops = insulinStops(treatments);
  const pauses = automaticPauses(treatments);

  const autoCorrectionBolus = treatments.filter(isAutomaticBolus);
  const manualBolus = treatments.filter(isManualBolus);
  const extendedNowBolus = extendedNowBoluses(treatments);
  const extended = extendedBoluses(treatments);

  const isNear = (time, pointTime) => Math.abs(time - pointTime) < 3 * 60000;
  const nearest = (list, pointTime, getTime = bolusTime) =>
    list.find((t) => isNear(getTime(t), pointTime));

  return chartPoints.map((point) => {
    const pointTime = point.timestamp.getTime();

    const activeBasal = basals.find((b) => {
      const start = new Date(b.created_at).getTime();
      const end = start + b.duration * 60000;
      return pointTime >= start && pointTime <= end;
    });

    const insulinStop = insulinStopAt(stops, pointTime);
    const isSuspended = Boolean(insulinStop);

    const basalRate = isSuspended ? 0 : (activeBasal?.rate ?? null);

    return {
      ...point,
      basalRate,
      // A suspension already says why insulin stopped.
      automaticPause:
        !isSuspended && basalRate === 0
          ? (pauses.find((p) => pointTime >= p.start && pointTime <= p.end) ??
            null)
          : null,
      manualBolus: nearest(manualBolus, pointTime)?.insulin ?? null,
      carbs: Number(nearest(manualBolus, pointTime)?.carbs) || null,
      extendedNowBolus:
        nearest(extendedNowBolus, pointTime, (bolus) => bolus.timestamp)
          ?.insulin ?? null,
      autoCorrectionBolus:
        nearest(autoCorrectionBolus, pointTime)?.insulin ?? null,
      // Delivering at this time, or, without a known start, finishing near it
      extendedBolus:
        extended.find(
          (b) =>
            b.bolusStart === pointTime ||
            (b.start === null
              ? isNear(b.end, pointTime)
              : pointTime >= b.start && pointTime <= b.end),
        ) ?? null,
      suspended: isSuspended,
      insulinStop,
    };
  });
}

// Treatments have their own timeline, even when there are no CGM readings
export function treatmentChartPoints(treatments, startTime, endTime) {
  const times = new Set([startTime, endTime]);
  const nowBoluses = extendedNowBoluses(treatments);
  for (const treatment of treatments) {
    const start = new Date(treatment.created_at).getTime();
    const end = start + Number(treatment.duration) * 60000;
    const extendedStart = Date.parse(treatment.extendedStart);
    const extendedEnd = Date.parse(treatment.extendedEnd);
    const bolusStartedAt = Date.parse(treatment.bolusStartedAt);
    for (const time of [
      start,
      end,
      end + 1,
      extendedStart,
      extendedEnd,
      bolusStartedAt,
    ]) {
      if (Number.isFinite(time) && time >= startTime && time <= endTime)
        times.add(time);
    }
  }
  const points = [...times]
    .sort((a, b) => a - b)
    .map((time) => ({ timestamp: new Date(time), chartTime: time }));
  return mergeTreatments(points, treatments).map((point) => {
    const events = treatments.filter((t) => bolusTime(t) === point.chartTime);
    return {
      ...point,
      manualBolus: totalInsulin(events.filter(isManualBolus)),
      extendedNowBolus: totalInsulin(
        nowBoluses.filter((bolus) => bolus.markerTime === point.chartTime),
      ),
      autoCorrectionBolus: totalInsulin(events.filter(isAutomaticBolus)),
    };
  });
}
