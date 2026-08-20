import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { GLUCOSE_CHART, GLUCOSE_TARGET } from '../config/glucose.js'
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
    </div>
  )
}

export default function GlucoseChart({ data, rangeHours = 24 }) {
  const labels = axisLabels(data, rangeHours)
  const chartPoints = data.map((reading, index) => ({ ...reading, chartIndex: index }))
  const lastIndex = Math.max(chartPoints.length - 1, 0)
  const tickValues = labels.map((_, index) => (index / 6) * lastIndex)
  const tickLabel = (value) => labels[Math.round((value / Math.max(lastIndex, 1)) * 6)] ?? ''

  return (
    <div
      className="chart-wrap"
      role="img"
      aria-label={`Glucose readings for the last ${rangeHours} hours. Target range is ${GLUCOSE_TARGET.low} to ${GLUCOSE_TARGET.high} millimoles per litre.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartPoints} margin={{ top: 10, right: 34, bottom: 0, left: 8 }} accessibilityLayer>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 8" />
          <ReferenceArea y1={GLUCOSE_TARGET.low} y2={GLUCOSE_TARGET.high} fill="var(--target-fill)" fillOpacity={0.8} stroke="none" />
          <ReferenceLine y={GLUCOSE_TARGET.low} />
          <ReferenceLine y={GLUCOSE_TARGET.high} />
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
          <YAxis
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
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--violet)', strokeOpacity: 0.25, strokeWidth: 1 }} />
          <Area
            type="linear"
            dataKey="value"
            stroke="none"
            fill="none"
            isAnimationActive={false}
            activeDot={{ r: 5, fill: 'var(--surface-soft)', stroke: 'var(--violet)', strokeWidth: 3 }}
            dot={(props) => (
              <circle
                cx={props.cx}
                cy={props.cy}
                r={props.index === lastIndex ? 5.5 : 2.6}
                fill={glucosePointColor(props.payload.value)}
                stroke={props.index === lastIndex ? 'var(--surface-soft)' : 'none'}
                strokeWidth={props.index === lastIndex ? 3 : 0}
              />
            )}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
