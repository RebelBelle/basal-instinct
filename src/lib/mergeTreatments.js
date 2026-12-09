import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_EXTENDED_BOLUS_NOTE,
} from '../config/insulin.js';

const isAutomaticBolus = (t) => t.notes === INSULIN_AUTOMATIC_BOLUS_NOTE;
// The extended part of an extended bolus; see INSULIN_EXTENDED_BOLUS_NOTE.
export const isExtendedBolusPart = (t) =>
  t.notes === INSULIN_EXTENDED_BOLUS_NOTE && t.extendedStart !== undefined;
// The upfront part of an extended bolus.
const isExtendedNowBolus = (t) =>
  t.notes === INSULIN_EXTENDED_BOLUS_NOTE && !isExtendedBolusPart(t);
const isManualBolus = (t) =>
  t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
  !isAutomaticBolus(t) &&
  t.notes !== INSULIN_EXTENDED_BOLUS_NOTE;

// Extended parts as { insulin, requested, start, end }, times in ms. start is
// null when unknown; requested is set only when it was stopped early.
export function extendedBoluses(treatments) {
  return treatments.filter(isExtendedBolusPart).map((t) => ({
    insulin: Number(t.insulin),
    requested: t.extendedRequested ? Number(t.extendedRequested) : null,
    start: t.extendedStart ? new Date(t.extendedStart).getTime() : null,
    end: new Date(t.created_at).getTime(),
  }));
}

const totalInsulin = (list) =>
  list.length ? list.reduce((sum, t) => sum + Number(t.insulin), 0) : null;

export function mergeTreatments(chartPoints, treatments) {
  const basals = treatments.filter(
    (t) => t.eventType === INSULIN_BASAL_EVENT_TYPE,
  );
  const suspensions = treatments.filter(
    (t) => t.eventType === 'Basal Suspension',
  );
  // Sort so each suspension ends at the earliest resume after it
  const resumes = treatments
    .filter((t) => t.eventType === 'Basal Resume')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  const autoCorrectionBolus = treatments.filter(isAutomaticBolus);
  const manualBolus = treatments.filter(isManualBolus);
  const extendedNowBolus = treatments.filter(isExtendedNowBolus);
  const extended = extendedBoluses(treatments);

  const isNear = (time, pointTime) => Math.abs(time - pointTime) < 3 * 60000;
  const nearest = (list, pointTime) =>
    list.find((t) => isNear(new Date(t.created_at).getTime(), pointTime));

  return chartPoints.map((point) => {
    const pointTime = point.timestamp.getTime();

    const activeBasal = basals.find((b) => {
      const start = new Date(b.created_at).getTime();
      const end = start + b.duration * 60000;
      return pointTime >= start && pointTime <= end;
    });

    const isSuspended = suspensions.some((s) => {
      const start = new Date(s.created_at).getTime();
      const nextResume = resumes.find(
        (r) => new Date(r.created_at).getTime() > start,
      );
      const end = nextResume
        ? new Date(nextResume.created_at).getTime()
        : Infinity;
      return pointTime >= start && pointTime < end;
    });

    return {
      ...point,
      basalRate: isSuspended ? 0 : (activeBasal?.rate ?? null),
      manualBolus: nearest(manualBolus, pointTime)?.insulin ?? null,
      carbs: Number(nearest(manualBolus, pointTime)?.carbs) || null,
      extendedNowBolus: nearest(extendedNowBolus, pointTime)?.insulin ?? null,
      autoCorrectionBolus:
        nearest(autoCorrectionBolus, pointTime)?.insulin ?? null,
      // Delivering at this time, or, without a known start, finishing near it
      extendedBolus:
        extended.find((b) =>
          b.start === null
            ? isNear(b.end, pointTime)
            : pointTime >= b.start && pointTime <= b.end,
        ) ?? null,
      suspended: isSuspended,
    };
  });
}

// Treatments have their own timeline, even when there are no CGM readings
export function treatmentChartPoints(treatments, startTime, endTime) {
  const times = new Set([startTime, endTime]);
  for (const treatment of treatments) {
    const start = new Date(treatment.created_at).getTime();
    const end = start + Number(treatment.duration) * 60000;
    const extendedStart = Date.parse(treatment.extendedStart);
    for (const time of [start, end, end + 1, extendedStart]) {
      if (Number.isFinite(time) && time >= startTime && time <= endTime)
        times.add(time);
    }
  }
  const points = [...times]
    .sort((a, b) => a - b)
    .map((time) => ({ timestamp: new Date(time), chartTime: time }));
  return mergeTreatments(points, treatments).map((point) => {
    const events = treatments.filter(
      (t) => new Date(t.created_at).getTime() === point.chartTime,
    );
    return {
      ...point,
      manualBolus: totalInsulin(events.filter(isManualBolus)),
      extendedNowBolus: totalInsulin(events.filter(isExtendedNowBolus)),
      autoCorrectionBolus: totalInsulin(events.filter(isAutomaticBolus)),
    };
  });
}
