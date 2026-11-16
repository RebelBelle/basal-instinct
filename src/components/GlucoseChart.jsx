import { useEffect, useRef, useState } from 'react';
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
} from 'recharts';
import { GLUCOSE_CHART, GLUCOSE_TARGET } from '../config/glucose.js';
import {
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_DIA_HOURS_FALLBACK,
  TEMP_BASAL,
} from '../config/insulin';
import { calculateIOB } from '../lib/calculateIOB.js';
import {
  diaFromProfileStore,
  getProfileHistory,
  profileStoreAt,
} from '../lib/nightscoutProfile.js';
import { tempBasalAt, tempBasalPeriods } from '../lib/tempBasal.js';
import {
  mergeTreatments,
  treatmentChartPoints,
} from '../lib/mergeTreatments.js';
import { formatClockTime } from '../lib/dateFormatters.js';
import Icon from '../components/Icon.jsx';

// A text summary for screen readers, since the chart itself is an image.
function describeChart(data, rangeHours) {
  const range = `Target range ${GLUCOSE_TARGET.low} to ${GLUCOSE_TARGET.high} ${GLUCOSE_TARGET.unit}`;
  if (!data.length)
    return `No glucose readings in the last ${rangeHours} hours. ${range}.`;
  const values = data.map((reading) => reading.value);
  const latest = data.at(-1);
  return [
    `Glucose over the last ${rangeHours} hours`,
    `latest ${latest.value} at ${formatClockTime(latest.timestamp)}`,
    `highest ${Math.max(...values)}`,
    `lowest ${Math.min(...values)}`,
    range,
  ].join(', ');
}

function glucosePointColor(value) {
  if (value < GLUCOSE_TARGET.low) return 'var(--danger)';
  if (value > GLUCOSE_TARGET.high) return 'var(--warning)';
  return 'var(--success)';
}

// The hover dot every series shares, filled with that series' color.
function hoverDot(fill) {
  const HoverDot = (props) => (
    <circle
      cx={props.cx}
      cy={props.cy}
      r={GLUCOSE_CHART.hoverDot.radius}
      fill={typeof fill === 'function' ? fill(props) : fill}
      stroke="var(--surface-soft)"
      strokeWidth={GLUCOSE_CHART.hoverDot.strokeWidth}
    />
  );
  return HoverDot;
}

// Ticks on round local clock times (e.g. every hour for 6h, every 4 hours
// for 24h), so each label matches the moment it marks.
function axisTicks(startTime, endTime, rangeHours) {
  const stepMinutes = (rangeHours * 60) / GLUCOSE_CHART.axisTickCount;
  const tick = new Date(startTime);
  tick.setHours(0, 0, 0, 0);
  while (tick.getTime() <= startTime)
    tick.setMinutes(tick.getMinutes() + stepMinutes);

  const ticks = [];
  while (tick.getTime() <= endTime) {
    ticks.push(tick.getTime());
    tick.setMinutes(tick.getMinutes() + stepMinutes);
  }
  return ticks;
}

// Keep every nth label, counting back from the newest, so narrow charts
// show fewer times instead of crowding them.
function labelTicks(ticks, plotWidth) {
  const fits = Math.max(
    1,
    Math.floor(plotWidth / GLUCOSE_CHART.axisLabelMinSpacing),
  );
  const step = Math.ceil(ticks.length / fits);
  return ticks.filter((_, index) => (ticks.length - 1 - index) % step === 0);
}

function tickLabel(value) {
  const date = new Date(value);
  return formatClockTime(date, { showMinutes: date.getMinutes() !== 0 });
}

function tempBasalPercent(period) {
  if (period.percent === null) return null;
  return `${period.estimated ? '~' : ''}${period.percent}%`;
}

function tempBasalTimes(period) {
  const start = formatClockTime(new Date(period.start));
  const stop = period.ongoing ? 'Now' : formatClockTime(new Date(period.end));
  return `${start} – ${stop}`;
}

function tempBasalRate(rate, period) {
  const percent = tempBasalPercent(period);
  return `${rate.toFixed(1)} u/hr${percent ? ` (${percent})` : ''}`;
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const reading = payload[0].payload;
  const time = reading.timestamp
    ? formatClockTime(reading.timestamp)
    : reading.time;

  return (
    <div className="chart-tooltip">
      <span>{time}</span>
      {reading.value != null && (
        <strong>
          {reading.value.toFixed(1)} <small>mmol/L</small>
        </strong>
      )}
      <div>
        {reading.basalRate !== null &&
          reading.basalRate !== undefined &&
          (reading.tempBasal && !reading.suspended ? (
            <>
              <small>
                Temp Basal:{' '}
                {tempBasalRate(reading.basalRate, reading.tempBasal)}
              </small>
              <br />
              <small>Start/Stop: {tempBasalTimes(reading.tempBasal)}</small>
            </>
          ) : (
            <small>
              Basal{reading.suspended && ' Suspended'}:{' '}
              {reading.basalRate.toFixed(1)} u/hr
            </small>
          ))}
      </div>
      <div>
        {reading.manualBolus !== null && reading.manualBolus !== undefined && (
          <small>Manual Bolus: {reading.manualBolus.toFixed(2)} u</small>
        )}
      </div>
      <div>
        {reading.autoCorrectionBolus !== null &&
          reading.autoCorrectionBolus !== undefined && (
            <small>
              Auto-Correction Bolus: {reading.autoCorrectionBolus.toFixed(2)} u
            </small>
          )}
      </div>
      {reading.iob != null && <small>IOB: {reading.iob.toFixed(2)} u</small>}
    </div>
  );
}

export default function GlucoseChart({
  data,
  treatmentData = [],
  rangeHours = 24,
  // The basal panel needs a pump connection; without one it isn't drawn.
  showInsulin = false,
  endTime = data.at(-1)?.timestamp ?? new Date(),
}) {
  const [profiles, setProfiles] = useState([]);
  const chartRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setChartWidth(entry.contentRect.width),
    );
    setChartWidth(chartRef.current.clientWidth);
    observer.observe(chartRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    getProfileHistory().then((records) => {
      if (!cancelled) setProfiles(records);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const diaHours = diaFromProfileStore(
    profileStoreAt(profiles, endTime.getTime()),
    INSULIN_DIA_HOURS_FALLBACK,
  );

  const boluses = treatmentData
    .filter((t) => t.eventType === INSULIN_BOLUS_EVENT_TYPE && t.insulin)
    .map((t) => ({
      insulin: Number(t.insulin),
      timestamp: new Date(t.created_at).getTime(),
    }));

  const startTime = endTime.getTime() - rangeHours * 60 * 60 * 1000;
  const tempBasals = tempBasalPeriods(treatmentData, profiles)
    .filter((period) => period.end >= startTime && period.start <= endTime)
    .map((period) => ({
      ...period,
      ongoing: period.end >= endTime.getTime() - TEMP_BASAL.maxGapMs,
    }));
  const chartPoints = mergeTreatments(data, treatmentData).map((reading) => ({
    ...reading,
    chartTime: reading.timestamp.getTime(),
    tempBasal: tempBasalAt(tempBasals, reading.timestamp.getTime()),
    iob:
      treatmentData.length > 0
        ? calculateIOB(reading.timestamp.getTime(), boluses, diaHours)
        : null,
  }));
  const treatmentPoints = treatmentChartPoints(
    treatmentData,
    startTime,
    endTime.getTime(),
  ).map((point) => ({
    ...point,
    tempBasal: tempBasalAt(tempBasals, point.chartTime),
  }));
  const lastIndex = Math.max(chartPoints.length - 1, 0);
  const tickValues = axisTicks(startTime, endTime.getTime(), rangeHours);
  const compact = chartWidth > 0 && chartWidth < GLUCOSE_CHART.compactBelow;
  const axisWidth = GLUCOSE_CHART.axisWidth[compact ? 'compact' : 'full'];
  // Both panels share one plot area, so readings and basal line up in time.
  const glucoseMargin = { top: 10, right: 34, bottom: 0, left: 8 };
  const basalMargin = {
    ...glucoseMargin,
    top: 0,
    left: glucoseMargin.left + axisWidth,
  };
  const labelValues = chartWidth
    ? labelTicks(tickValues, chartWidth - basalMargin.left - basalMargin.right)
    : tickValues;
  const maxBasal = Math.max(
    ...treatmentPoints.map((point) => point.basalRate ?? 0),
    0.1,
  );
  const zeroBasalMarkerHeight = maxBasal * 0.04;
  // The labelled time axis sits under whichever panel is at the bottom.
  const timeAxis = (
    <XAxis
      xAxisId="time"
      type="number"
      dataKey="chartTime"
      domain={[startTime, endTime.getTime()]}
      allowDataOverflow
      ticks={labelValues}
      tickFormatter={tickLabel}
      tickLine={{ stroke: 'var(--line)' }}
      tickSize={4}
      axisLine={{ stroke: 'var(--line)' }}
      tick={{ fill: 'var(--muted)', fontSize: 11 }}
      interval={0}
      height={28}
    />
  );

  return (
    <div
      className={`chart-wrap${showInsulin ? '' : ' chart-wrap-glucose-only'}`}
      ref={chartRef}>
      <div
        className="chart-panel-glucose"
        role="img"
        aria-label={describeChart(data, rangeHours)}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartPoints}
            margin={glucoseMargin}
            accessibilityLayer>
            <CartesianGrid
              yAxisId="glucose"
              stroke="var(--line)"
              strokeDasharray="2 8"
            />
            <ReferenceArea
              yAxisId="glucose"
              y1={GLUCOSE_TARGET.low}
              y2={GLUCOSE_TARGET.high}
              fill="var(--success-soft)"
              fillOpacity={0.8}
              stroke="none"
            />
            {/* A quiet dotted line marks the low limit instead of a red band */}
            <ReferenceLine
              yAxisId="glucose"
              y={GLUCOSE_TARGET.low}
              stroke="var(--danger)"
              strokeDasharray="1 4"
              strokeLinecap="round"
              strokeWidth={1.5}
            />
            <XAxis
              type="number"
              dataKey="chartTime"
              domain={[startTime, endTime.getTime()]}
              allowDataOverflow
              ticks={tickValues}
              // Draws nothing but keeps the hourly grid; tick={false} drops it
              tick={() => null}
              tickLine={false}
              axisLine={false}
              interval={0}
              height={showInsulin ? 4 : 0}
            />
            {!showInsulin && timeAxis}

            {/* Glucose Axis */}
            <YAxis
              yAxisId="glucose"
              domain={[GLUCOSE_CHART.min, GLUCOSE_CHART.max]}
              allowDataOverflow={data.length === 0}
              ticks={[
                GLUCOSE_TARGET.low,
                GLUCOSE_TARGET.high,
                GLUCOSE_CHART.max,
              ]}
              tickFormatter={(value) => {
                if (compact) return value;
                if (value === GLUCOSE_TARGET.low) return `Low ${value}`;
                if (value === GLUCOSE_TARGET.high) return `High ${value}`;
                return value;
              }}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              width={axisWidth}
              label={{
                value: GLUCOSE_TARGET.unit,
                angle: -90,
                position: 'insideLeft',
                fill: 'var(--muted)',
                fontSize: 10,
              }}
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
              activeDot={hoverDot((props) =>
                glucosePointColor(props.payload.value),
              )}
              dot={(props) => (
                <circle
                  cx={props.cx}
                  cy={props.cy}
                  r={
                    props.index === lastIndex
                      ? GLUCOSE_CHART.hoverDot.radius
                      : 2.6
                  }
                  fill={glucosePointColor(props.payload.value)}
                  stroke={
                    props.index === lastIndex ? 'var(--surface-soft)' : 'none'
                  }
                  strokeWidth={
                    props.index === lastIndex
                      ? GLUCOSE_CHART.hoverDot.strokeWidth
                      : 0
                  }
                />
              )}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {showInsulin && (
        <div
          className="chart-panel-basal"
          role="img"
          aria-label={`Basal insulin rates for the last ${rangeHours} hours.${tempBasals
            .map(
              (period) =>
                ` Temp Basal${tempBasalPercent(period) ? ` ${tempBasalPercent(period)}` : ''}: ${tempBasalTimes(period)}.`,
            )
            .join('')}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={treatmentPoints}
              margin={basalMargin}
              accessibilityLayer>
              <YAxis
                domain={[0, maxBasal]}
                allowDataOverflow
                width={axisWidth}
                hide
              />
              <Tooltip content={<ChartTooltip />} />

              {/* Bolus Markers */}
              <Scatter
                dataKey={() => 0}
                shape={(props) => {
                  const { manualBolus, autoCorrectionBolus } = props.payload;
                  if (!manualBolus && !autoCorrectionBolus) return null;

                  const rows = [
                    manualBolus > 0 && {
                      name: 'Droplet',
                      color: 'var(--basal)',
                    },
                    autoCorrectionBolus > 0 && {
                      name: 'Zap',
                      color: 'var(--primary)',
                    },
                  ].filter(Boolean);

                  return (
                    <g>
                      {rows.map(({ name, color }) => (
                        <Icon
                          key={name}
                          aria-hidden="true"
                          name={name}
                          size={16}
                          color={color}
                          x={props.cx - 8}
                          y={0}
                        />
                      ))}
                    </g>
                  );
                }}
              />

              {/* Basal Background Layer */}
              <Area
                type="stepAfter"
                dataKey="basalRate"
                stroke="none"
                fill="var(--basal)"
                activeDot={hoverDot('var(--basal)')}
                isAnimationActive={true}
              />

              {/* Temp Basal Overlay */}
              <Area
                type="stepAfter"
                dataKey={(point) =>
                  point.tempBasal && !point.suspended ? point.basalRate : null
                }
                stroke="none"
                fill="var(--basal-temp)"
                fillOpacity={1}
                activeDot={hoverDot('var(--basal-temp)')}
                connectNulls={false}
                isAnimationActive={true}
              />

              {/* Zero Basal */}
              <Line
                type="stepAfter"
                dataKey={(point) =>
                  point.basalRate === 0 ? zeroBasalMarkerHeight : null
                }
                stroke="var(--danger)"
                strokeWidth={2}
                dot={false}
                activeDot={hoverDot('var(--danger)')}
                connectNulls={false}
                isAnimationActive={true}
              />

              {/* Time Markers */}
              <XAxis
                type="number"
                dataKey="chartTime"
                domain={[startTime, endTime.getTime()]}
                allowDataOverflow
                ticks={labelValues}
                tickFormatter={tickLabel}
                tickLine={{ stroke: 'var(--line)' }}
                tickSize={4}
                axisLine={{ stroke: 'var(--line)' }}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                interval={0}
                height={28}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
