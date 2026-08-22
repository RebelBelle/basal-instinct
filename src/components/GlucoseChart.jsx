import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Droplet } from 'lucide-react'
import { GLUCOSE_CHART, GLUCOSE_TARGET } from '../config/glucose.js'
import { mergeTreatments } from '../lib/mergeTreatments.js'
import { formatClockTime } from '../lib/dateFormatters.js'

function glucosePointColor(value) {
  if (value < GLUCOSE_TARGET.low) return 'var(--danger)'
  if (value > GLUCOSE_TARGET.high) return 'var(--warning)'
  return 'var(--success)'
}

function axisLabels(data, rangeHours) {
  const latest = data.at(-1)?.timestamp ?? new Date()
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(latest.getTime() - rangeHours * 60 * 60 * 1000 * (1 - index / 6))
    const showMinutes = rangeHours <= 3 || index === 6
    return formatClockTime(date, { showMinutes })
  })
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const reading = payload[0].payload
  const time = reading.timestamp ? formatClockTime(reading.timestamp) : reading.time

  return (
    <div className="chart-tooltip">
      <span>{time}</span>
      <strong>{reading.value.toFixed(1)} <small>mmol/L</small></strong>
      <div>
        {reading.basalRate !== null && reading.basalRate !== undefined && (
        <small>Basal: {reading.basalRate.toFixed(1)} u/hr</small>
        )}
      </div>
      <div>
        {reading.bolusInsulin !== null && reading.bolusInsulin !== undefined && (
        <small>Food Bolus: {reading.bolusInsulin.toFixed(1)} u</small>
        )}
      </div>
    </div>
  )
}

export default function GlucoseChart({ data, treatmentData = [], rangeHours = 24 }) {
  const labels = axisLabels(data, rangeHours)
  const chartPoints = mergeTreatments(data, treatmentData).map((reading, index) => ({ ...reading, chartIndex: index }))
  const lastIndex = Math.max(chartPoints.length - 1, 0)
  const tickValues = labels.map((_, index) => (index / 6) * lastIndex)
  const tickLabel = (value) => labels[Math.round((value / Math.max(lastIndex, 1)) * 6)] ?? ''
  const maxBasal = Math.max(...chartPoints.map((point) => point.basalRate ?? 0), 0.1)
  const zeroBasalMarkerHeight = maxBasal * 0.04

  return (
    <div className="chart-wrap">
      <div
      className="chart-panel-glucose"
      role="img" aria-label={`Glucose readings for the last ${rangeHours} hours. Target range is ${GLUCOSE_TARGET.low} to ${GLUCOSE_TARGET.high} millimoles per litre.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartPoints} margin={{ top: 10, right: 34, bottom: 0, left: 8 }} accessibilityLayer>
            <CartesianGrid stroke="var(--line)" strokeDasharray="2 8" />
            <ReferenceArea yAxisId="glucose" y1={GLUCOSE_TARGET.low} y2={GLUCOSE_TARGET.high} fill="var(--target-fill)" fillOpacity={0.8} stroke="none" />
            <ReferenceLine yAxisId="glucose" y={GLUCOSE_TARGET.low} />
            <ReferenceLine yAxisId="glucose" y={GLUCOSE_TARGET.high} />
            <XAxis
              type="number"
              dataKey="chartIndex"
              domain={[0, lastIndex]}
              ticks={tickValues}
              tick={false}
              tickLine={false}
              axisLine={false}
              interval={0}
              height={4}
            />

            {/* Glucose Axis */}
            <YAxis
              yAxisId="glucose" 
              domain={[GLUCOSE_CHART.min, GLUCOSE_CHART.max]}
              ticks={[GLUCOSE_CHART.min, GLUCOSE_TARGET.low, GLUCOSE_TARGET.high, GLUCOSE_CHART.max]}
              tickFormatter={(value) => {
                if (value === GLUCOSE_TARGET.low) return `Low ${value}`
                if (value === GLUCOSE_TARGET.high) return `High ${value}`
                return value
              }}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              width={68}
              label={{ value: GLUCOSE_TARGET.unit, angle: -90, position: 'insideLeft', fill: 'var(--muted)', fontSize: 10 }}
            />

            <Tooltip content={<ChartTooltip />} />
            
            {/* Glucose Area */}
            <Area
              yAxisId="glucose"
              type="linear"
              dataKey="value"
              stroke="none"
              fill="none"
              isAnimationActive={true}
              activeDot={(props) => (
                <circle
                  cx={props.cx}
                  cy={props.cy}
                  r={6}
                  fill={glucosePointColor(props.payload.value)}
                  stroke="var(--surface-soft)"
                  strokeWidth={3}
                />
              )}
              dot={(props) => (
                <circle
                  cx={props.cx}
                  cy={props.cy}
                  r={props.index === lastIndex ? 6 : 2.6}
                  fill={glucosePointColor(props.payload.value)}
                  stroke={props.index === lastIndex ? 'var(--surface-soft)' : 'none'}
                  strokeWidth={props.index === lastIndex ? 3 : 0}
                />
              )}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-panel-basal"
        role="img" aria-label={`Basal insulin rates for the last ${rangeHours} hours.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartPoints} margin={{ top: 0, right: 32, bottom: 0, left: 68 }} accessibilityLayer>
            <YAxis domain={[0, 'dataMax']} width={68} hide />

            {/* Bolus Markers */}
            <Scatter
              dataKey="basalRate"
              shape={(props) =>
                props.payload.bolusInsulin
                ? (
                  <g>
                    <text
                      x={props.cx}
                      y={25}
                      textAnchor="middle"
                      fontSize={12}
                      fill="var(--muted)"
                    >
                      {props.payload.bolusInsulin}
                    </text>
                    <Droplet x={props.cx - 8} y={0} size={16} fill="var(--sky)" strokeWidth={0} />
                  </g>
                )
                : null
              }
            />

            {/* Basal Background Layer */}
            <Area
              type="stepAfter"
              dataKey="basalRate"
              stroke="none"
              fill="var(--sky)"
              isAnimationActive={true} />

            {/* Zero Bolus */}
            <Line
              type="stepAfter"
              dataKey={(point) => (point.basalRate === 0 ? zeroBasalMarkerHeight : null)}
              stroke="var(--danger)"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={true}
            />

            {/* Time Markers */}
            <XAxis
              type="number"
              dataKey="chartIndex"
              domain={[0, lastIndex]}
              ticks={tickValues}
              tickFormatter={tickLabel}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              interval={0}
              height={28}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
