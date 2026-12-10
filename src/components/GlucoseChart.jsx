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
  useActiveTooltipDataPoints,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
} from 'recharts';
import { GLUCOSE_CHART, GLUCOSE_TARGET } from '../config/glucose.js';
import {
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_DIA_HOURS_FALLBACK,
  INSULIN_EXTENDED_DOSE_STEP_MINUTES,
  TEMP_BASAL,
} from '../config/insulin';
import { calculateIOB, spreadDose } from '../lib/calculateIOB.js';
import {
  diaFromProfileStore,
  getProfileHistory,
  profileStoreAt,
} from '../lib/nightscoutProfile.js';
import { tempBasalAt, tempBasalPeriods } from '../lib/tempBasal.js';
import {
  extendedBoluses,
  isExtendedBolusPart,
  mergeTreatments,
  treatmentChartPoints,
} from '../lib/mergeTreatments.js';
import { formatClockTime, formatSpanMinutes } from '../lib/dateFormatters.js';
import { INSULIN_BOLUS_LABEL } from '../config/insulin.js';
import { MEAL_CARB_UNIT } from '../config/meals.js';
import { mealAt, mealRises } from '../lib/meals.js';
import Icon from '../components/Icon.jsx';

// A text summary for screen readers, since the chart itself is an image.
function describeChart(data, rangeHours, rises = []) {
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
  ]
    .join(', ')
    .concat(
      rises
        .map(
          (meal) =>
            `. Meal at ${formatClockTime(new Date(meal.time))}, ${meal.carbs} ${MEAL_CARB_UNIT} carbs${meal.peak ? `, ${peakLabel(meal).toLowerCase()}` : ''}`,
        )
        .join(''),
    );
}

// What a meal's rise reached, such as "Peak 11.0 after 1 hr 5 min"; see
// mealRises for the outcomes
const PEAK_LABELS = Object.freeze({
  peak: 'Peak',
  open: 'Highest so far',
  'cut-short': 'Still rising at next meal:',
});
const FLAT_LABELS = Object.freeze({
  'no-clear-rise': 'No clear rise',
  'no-rise-yet': 'No clear rise yet',
});
function peakLabel(meal) {
  if (FLAT_LABELS[meal.outcome]) return FLAT_LABELS[meal.outcome];
  const after = formatSpanMinutes(meal.minutesToPeak, { withMinutes: true });
  return `${PEAK_LABELS[meal.outcome]} ${meal.peak.value.toFixed(1)} after ${after}`;
}

// Meal marks along the bottom of the glucose panel, and, while the hover or
// keyboard focus is inside a meal's window, its rise: a ring on the peak, a
// line up from the meal's first reading, a line across to the peak, and the
// peak with the time it took. No clear rise shows only its label, at the
// meal's reading. The label and the hover bubble sit on opposite
// sides of the hovered time, so neither covers the other; `onTooltipLeft`
// tells the chart which side the bubble takes.
function MealRises({ rises, onTooltipLeft }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale('glucose');
  const plot = usePlotArea();
  const [active] = useActiveTooltipDataPoints() ?? [];
  const meal = active ? mealAt(rises, active.chartTime) : null;
  const flat = Boolean(FLAT_LABELS[meal?.outcome]);
  const beforePeak =
    Boolean(meal) && !flat && active.chartTime < meal.peak.time;
  useEffect(() => onTooltipLeft(beforePeak), [beforePeak, onTooltipLeft]);
  if (!xScale || !yScale || !plot) return null;

  const { mealMarker, hoverDot } = GLUCOSE_CHART;
  const markY = plot.y + plot.height - mealMarker.iconSize;
  let rise = null;
  if (meal) {
    const mealX = xScale(meal.time);
    const startY = yScale(meal.start.value);
    const peakX = flat ? mealX : xScale(meal.peak.time);
    const peakY = flat ? startY : yScale(meal.peak.value);
    // Right of the peak while hovering before it, unless that runs out of room
    const labelRight =
      beforePeak && peakX + mealMarker.labelWidth < plot.x + plot.width;
    rise = (
      <g>
        {!flat && (
          <>
            <path
              className="chart-meal-guide"
              d={`M${mealX},${startY} V${peakY} H${peakX}`}
            />
            <circle
              cx={peakX}
              cy={peakY}
              r={hoverDot.radius + hoverDot.strokeWidth}
              fill="none"
              stroke={glucosePointColor(meal.peak.value)}
              strokeWidth={hoverDot.strokeWidth / 1.5}
            />
          </>
        )}
        <text
          className="chart-meal-label"
          x={peakX + (labelRight ? 1 : -1) * mealMarker.labelOffset}
          y={peakY - mealMarker.labelOffset}
          dominantBaseline="middle"
          textAnchor={labelRight ? 'start' : 'end'}>
          {peakLabel(meal)}
        </text>
      </g>
    );
  }

  return (
    <g pointerEvents="none" aria-hidden="true">
      {rises.map((item) => (
        <Icon
          key={item.time}
          name="Utensils"
          size={mealMarker.iconSize}
          color={item === meal ? 'var(--ink)' : 'var(--muted)'}
          x={xScale(item.time) - mealMarker.iconSize / 2}
          y={markY}
        />
      ))}
      {rise}
    </g>
  );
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
      stroke="var(--surface)"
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

function periodTimes(period) {
  const start = formatClockTime(new Date(period.start));
  const stop = period.ongoing ? 'Now' : formatClockTime(new Date(period.end));
  return `${start} – ${stop}`;
}

// Delivered units, and the requested units when it was stopped early
function extendedAmount({ insulin, requested }) {
  return requested === null
    ? `${insulin.toFixed(2)} u`
    : `${insulin.toFixed(2)} of ${requested.toFixed(2)} u (Cancelled)`;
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
    <div className="tooltip chart-tooltip">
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
              <small>Start/Stop: {periodTimes(reading.tempBasal)}</small>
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
          <small>
            {INSULIN_BOLUS_LABEL.manual.one}: {reading.manualBolus.toFixed(2)} u
          </small>
        )}
      </div>
      {reading.carbs != null && (
        <div>
          <small>
            Carbs: {reading.carbs} {MEAL_CARB_UNIT}
          </small>
        </div>
      )}
      {reading.extendedNowBolus != null && (
        <div>
          <small>
            Extended Bolus (Now): {reading.extendedNowBolus.toFixed(2)} u
          </small>
        </div>
      )}
      <div>
        {reading.autoCorrectionBolus !== null &&
          reading.autoCorrectionBolus !== undefined && (
            <small>
              {INSULIN_BOLUS_LABEL.automatic.one}:{' '}
              {reading.autoCorrectionBolus.toFixed(2)} u
            </small>
          )}
      </div>
      {reading.extendedBolus && (
        <div>
          <small>
            Extended Bolus (Later): {extendedAmount(reading.extendedBolus)}
          </small>
          {reading.extendedBolus.start !== null && (
            <>
              <br />
              <small>Start/Stop: {periodTimes(reading.extendedBolus)}</small>
            </>
          )}
        </div>
      )}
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
  const [tooltipLeft, setTooltipLeft] = useState(false);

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

  // Extended parts with a known start count as they're delivered.
  const extendedPeriods = extendedBoluses(treatmentData).filter(
    (b) => b.start !== null,
  );
  const boluses = treatmentData
    .filter(
      (t) =>
        t.eventType === INSULIN_BOLUS_EVENT_TYPE &&
        t.insulin &&
        !(isExtendedBolusPart(t) && t.extendedStart),
    )
    .map((t) => ({
      insulin: Number(t.insulin),
      timestamp: new Date(t.created_at).getTime(),
    }))
    .concat(
      extendedPeriods.flatMap((b) =>
        spreadDose(b, INSULIN_EXTENDED_DOSE_STEP_MINUTES),
      ),
    );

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
  const rises = mealRises(data, treatmentData, { now: endTime }).filter(
    (meal) => meal.time >= startTime && meal.time <= endTime.getTime(),
  );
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
  const { bolusMarker } = GLUCOSE_CHART;
  const visibleExtendedPeriods = extendedPeriods.filter(
    (period) => period.end > startTime && period.start < endTime.getTime(),
  );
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
      tickLine={{ className: GLUCOSE_CHART.ruleClass }}
      tickSize={4}
      axisLine={{ className: GLUCOSE_CHART.ruleClass }}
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
        aria-label={describeChart(data, rangeHours, rises)}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartPoints}
            margin={glucoseMargin}
            accessibilityLayer>
            <CartesianGrid
              yAxisId="glucose"
              stroke="var(--border-color)"
              strokeDasharray="2 8"
            />
            {/* Plain lines like the hour axis mark the target range,
                instead of a filled band */}
            {[GLUCOSE_TARGET.high, GLUCOSE_TARGET.low].map((limit) => (
              <ReferenceLine
                key={limit}
                yAxisId="glucose"
                y={limit}
                shape={(props) => (
                  <line {...props} className={GLUCOSE_CHART.ruleClass} />
                )}
              />
            ))}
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

            <Tooltip
              content={<ChartTooltip />}
              reverseDirection={{ x: tooltipLeft, y: false }}
            />

            <MealRises rises={rises} onTooltipLeft={setTooltipLeft} />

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
                  stroke={props.index === lastIndex ? 'var(--surface)' : 'none'}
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
                ` Temp Basal${tempBasalPercent(period) ? ` ${tempBasalPercent(period)}` : ''}: ${periodTimes(period)}.`,
            )
            .join('')}${visibleExtendedPeriods
            .map(
              (period) =>
                ` Extended Bolus (Later) ${extendedAmount(period)}: ${periodTimes(period)}.`,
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

              {/* Extended Bolus Delivery, in the bolus icon row */}
              {visibleExtendedPeriods.map((period) => (
                <ReferenceArea
                  key={period.end}
                  x1={Math.max(period.start, startTime)}
                  x2={Math.min(period.end, endTime.getTime())}
                  shape={({ x, y, width }) => (
                    <rect
                      x={x}
                      y={y + (bolusMarker.iconSize - bolusMarker.barHeight) / 2}
                      width={Math.max(width, bolusMarker.barHeight)}
                      height={bolusMarker.barHeight}
                      rx={bolusMarker.barHeight / 2}
                      fill="var(--basal)"
                    />
                  )}
                />
              ))}

              {/* Bolus Markers */}
              <Scatter
                dataKey={() => 0}
                shape={(props) => {
                  const {
                    manualBolus,
                    extendedNowBolus,
                    autoCorrectionBolus,
                    extendedBolus,
                  } = props.payload;
                  // Without a start, an extended part shows where it finished.
                  const extendedEnd =
                    extendedBolus?.start === null &&
                    extendedBolus.end === props.payload.chartTime;
                  const userBolus = manualBolus > 0 || extendedNowBolus > 0;
                  if (!userBolus && !autoCorrectionBolus && !extendedEnd)
                    return null;

                  const rows = [
                    userBolus && {
                      name: 'Droplet',
                      color: 'var(--basal)',
                    },
                    autoCorrectionBolus > 0 && {
                      name: 'Zap',
                      color: 'var(--primary)',
                    },
                    extendedEnd && {
                      name: 'Hourglass',
                      color: 'var(--basal)',
                    },
                  ].filter(Boolean);

                  return (
                    <g>
                      {rows.map(({ name, color }) => (
                        <Icon
                          key={name}
                          aria-hidden="true"
                          name={name}
                          size={bolusMarker.iconSize}
                          color={color}
                          x={props.cx - bolusMarker.iconSize / 2}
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

              {/* Suspended Basal */}
              <Line
                type="stepAfter"
                dataKey={(point) =>
                  point.suspended ? zeroBasalMarkerHeight : null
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
                tickLine={{ className: GLUCOSE_CHART.ruleClass }}
                tickSize={4}
                axisLine={{ className: GLUCOSE_CHART.ruleClass }}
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
