export function mergeTreatments(chartPoints, treatments) {
  const basals = treatments.filter(t => t.eventType === 'Temp Basal')
  const boluses = treatments.filter(t => t.eventType?.includes('Bolus'))

  return chartPoints.map((point) => {
    const pointTime = point.timestamp.getTime()

    const activeBasal = basals.find((b) => {
      const start = new Date(b.created_at).getTime()
      const end = start + b.duration * 60000
      return pointTime >= start && pointTime <= end
    })

    const nearestBolus = boluses.find(
      (b) => Math.abs(new Date(b.created_at).getTime() - pointTime) < 3 * 60000 // within 3 min of a reading
    )

    return {
      ...point,
      basalRate: activeBasal?.rate ?? null,
      bolusInsulin: nearestBolus?.insulin ?? null,
    }
  })
}