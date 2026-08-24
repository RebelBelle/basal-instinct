export function mergeTreatments(chartPoints, treatments) {
  const basals = treatments.filter(t => t.eventType === 'Temp Basal')
  const suspensions = treatments.filter(t => t.eventType === 'Basal Suspension')
  const resumes = treatments.filter(t => t.eventType === 'Basal Resume')

  const autoCorrectionBolus = treatments.filter(t => t.notes === 'Automatic Bolus')
  const manualBolus = treatments.filter(t => t.eventType === 'Combo Bolus' && t.notes !== 'Automatic Bolus')

  const nearest = (list, pointTime) =>
  list.find((t) => Math.abs(new Date(t.created_at).getTime() - pointTime) < 3 * 60000)

  return chartPoints.map((point) => {
    const pointTime = point.timestamp.getTime()

    const activeBasal = basals.find((b) => {
      const start = new Date(b.created_at).getTime()
      const end = start + b.duration * 60000
      return pointTime >= start && pointTime <= end
    })

    const isSuspended = suspensions.some((s) => {
      const start = new Date(s.created_at).getTime()
      const nextResume = resumes.find((r) => new Date(r.created_at).getTime() > start)
      const end = nextResume ? new Date(nextResume.created_at).getTime() : Infinity
      return pointTime >= start && pointTime < end
    })

    return {
      ...point,
      basalRate: activeBasal?.rate ?? null,
      manualBolus: nearest(manualBolus, pointTime)?.insulin ?? null,
      autoCorrectionBolus: nearest(autoCorrectionBolus, pointTime)?.insulin ?? null,
      suspended: isSuspended,
    }
  })
}