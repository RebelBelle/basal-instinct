import {
  INSULIN_AUTOMATIC_BOLUS_NOTE,
  INSULIN_BOLUS_EVENT_TYPE,
} from '../config/insulin.js';

export function mergeTreatments(chartPoints, treatments) {
  const basals = treatments.filter((t) => t.eventType === 'Temp Basal');
  const suspensions = treatments.filter(
    (t) => t.eventType === 'Basal Suspension',
  );
  const resumes = treatments.filter((t) => t.eventType === 'Basal Resume');

  const autoCorrectionBolus = treatments.filter(
    (t) => t.notes === INSULIN_AUTOMATIC_BOLUS_NOTE,
  );
  const manualBolus = treatments.filter(
    (t) =>
      t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
      t.notes !== INSULIN_AUTOMATIC_BOLUS_NOTE,
  );

  const nearest = (list, pointTime) =>
    list.find(
      (t) => Math.abs(new Date(t.created_at).getTime() - pointTime) < 3 * 60000,
    );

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
      basalRate: activeBasal?.rate ?? null,
      manualBolus: nearest(manualBolus, pointTime)?.insulin ?? null,
      autoCorrectionBolus:
        nearest(autoCorrectionBolus, pointTime)?.insulin ?? null,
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
    for (const time of [start, end, end + 1]) {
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
    const manual = events.filter(
      (t) =>
        t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
        t.notes !== INSULIN_AUTOMATIC_BOLUS_NOTE,
    );
    const automatic = events.filter(
      (t) => t.notes === INSULIN_AUTOMATIC_BOLUS_NOTE,
    );
    return {
      ...point,
      manualBolus: manual.length
        ? manual.reduce((sum, t) => sum + Number(t.insulin), 0)
        : null,
      autoCorrectionBolus: automatic.length
        ? automatic.reduce((sum, t) => sum + Number(t.insulin), 0)
        : null,
      basalRate: point.suspended ? 0 : point.basalRate,
    };
  });
}
