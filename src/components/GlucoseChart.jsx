import { Fragment, useEffect, useId, useRef, useState } from 'react';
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
import { INSULIN_ON_BOARD, INSULIN_UNIT, TEMP_BASAL } from '../config/insulin';
import { insulinOnBoardAt } from '../lib/insulinOnBoard.js';
import { getProfileHistory } from '../lib/nightscoutProfile.js';
import {
  formatInsulinRate,
  formatInsulinUnits,
} from '../lib/insulinFormatters.js';
import { tempBasalAt, tempBasalPeriods } from '../lib/tempBasal.js';
import { activityAt, activityPeriods } from '../lib/pumpActivity.js';
import {
  extendedBolusDeliveredAt,
  extendedBoluses,
  mergeTreatments,
  treatmentChartPoints,
} from '../lib/mergeTreatments.js';
import {
  formatClockTime,
  formatSpanMinutes,
  formatTimeRange,
} from '../lib/dateFormatters.js';
import {
  AUTOMATIC_PAUSE,
  INSULIN_BOLUS_LABEL,
  INSULIN_STOP,
} from '../config/insulin.js';
import { MEAL_CARB_UNIT } from '../config/meals.js';
import { mealAt, mealRises } from '../lib/meals.js';
import { PUMP_CHANGE } from '../config/pumpChanges.js';
import { addChanges, pumpChanges } from '../lib/pumpChanges.js';
import { settingsHistory } from '../lib/pumpSettings.js';
import Icon from '../components/Icon.jsx';

function FadeFill({ id, from, to = from, opacity: [start, end] }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} stopOpacity={start} />
      <stop offset="1" stopColor={to} stopOpacity={end} />
    </linearGradient>
  );
}

// A text summary for screen readers, since the chart itself is an image.
function describeChart(data, rangeHours, rises = [], changes = []) {
  const range = `Target range ${GLUCOSE_TARGET.low} to ${GLUCOSE_TARGET.high} ${GLUCOSE_TARGET.unit}`;
  const changeText = changes
    .map(
      (change) =>
        `. ${[`${PUMP_CHANGE.kinds[change.kind].label} at ${formatClockTime(new Date(change.time))}`, ...change.details].join(', ')}`,
    )
    .join('');
  if (!data.length)
    return `No glucose readings in the last ${rangeHours} hours. ${range}${changeText}.`;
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
            `. Meal at ${formatClockTime(new Date(meal.time))}, ${meal.carbs} ${MEAL_CARB_UNIT} carbs${meal.peak ? `, ${peakLabel(meal).join(' ').toLowerCase()}` : ''}`,
        )
        .join('')
        .concat(changeText),
    );
}

function describeExtendedBolus(bolus, time) {
  const started = formatClockTime(new Date(bolus.bolusStart ?? bolus.start));
  const now =
    bolus.now === null
      ? ''
      : `; ${formatInsulinUnits(bolus.now)} ${INSULIN_UNIT} delivered now`;
  const duration = formatSpanMinutes((bolus.end - bolus.start) / 60000);
  return `. Extended Bolus in progress: started ${started}${now}; estimated ${formatInsulinUnits(extendedBolusDeliveredAt(bolus, time))} of ${formatInsulinUnits(bolus.insulin)} ${INSULIN_UNIT} delivered later; duration ${duration}; expected end ${formatClockTime(new Date(bolus.end))}`;
}

// What a meal's rise reached, as a heading and its value, such as "Peak" and
// "11.0 after 1 hr 5 min"; see mealRises for the outcomes. No clear rise has
// a heading only.
const PEAK_LABELS = Object.freeze({
  peak: 'Peak',
  open: 'Highest so far',
  'cut-short': 'Still rising at next meal',
});
const FLAT_LABELS = Object.freeze({
  'no-clear-rise': 'No clear rise',
  'no-rise-yet': 'No clear rise yet',
});
function peakLabel(meal) {
  if (FLAT_LABELS[meal.outcome]) return [FLAT_LABELS[meal.outcome]];
  const after = formatSpanMinutes(meal.minutesToPeak, { withMinutes: true });
  return [
    PEAK_LABELS[meal.outcome],
    `${meal.peak.value.toFixed(1)} after ${after}`,
  ];
}

// Meal marks along the bottom of the glucose panel, and, while the hover or
// keyboard focus is inside a meal's window, its rise: a ring on the peak, a
// line up from the meal's first reading and a line across to the peak. The
// hover bubble names what the rise reached.
function MealRises({ rises }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale('glucose');
  const plot = usePlotArea();
  const [active] = useActiveTooltipDataPoints() ?? [];
  if (!xScale || !yScale || !plot) return null;

  const meal = active ? mealAt(rises, active.chartTime) : null;
  const { mealMarker, hoverDot } = GLUCOSE_CHART;
  const markY = plot.y + plot.height - mealMarker.iconSize;
  let rise = null;
  if (meal && !FLAT_LABELS[meal.outcome]) {
    const mealX = xScale(meal.time);
    const startY = yScale(meal.start.value);
    const peakX = xScale(meal.peak.time);
    const peakY = yScale(meal.peak.value);
    rise = (
      <g>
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

// Change marks share the meal marks' row, and move up a row where they would
// overlap a meal or each other.
function ChangeMarks({ changes, rises }) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  const [active] = useActiveTooltipDataPoints() ?? [];
  if (!xScale || !plot) return null;

  const size = GLUCOSE_CHART.mealMarker.iconSize;
  // Left edges of the icons already in each row, meals first
  const rows = [rises.map((meal) => xScale(meal.time) - size / 2)];
  const bottom = plot.y + plot.height - size;

  return (
    <g pointerEvents="none" aria-hidden="true">
      {changes.map((change) => {
        const x = xScale(change.time) - size / 2;
        // The scale has no size on the first render.
        if (!Number.isFinite(x)) return null;
        const free = rows.findIndex((taken) =>
          taken.every((other) => Math.abs(other - x) >= size),
        );
        const row = free === -1 ? rows.length : free;
        rows[row] = [...(rows[row] ?? []), x];
        return (
          <Icon
            key={`${change.kind}-${change.time}`}
            name={PUMP_CHANGE.kinds[change.kind].icon}
            size={size}
            color={
              active?.changes?.includes(change) ? 'var(--ink)' : 'var(--muted)'
            }
            x={x}
            y={bottom - row * size}
          />
        );
      })}
    </g>
  );
}

// Every bar that shows how long something ran. `kind` picks its color.
function DurationBar({ kind, x, y, width }) {
  const height = GLUCOSE_CHART.bolusMarker.barHeight;
  return (
    <rect
      className={`chart-bar chart-bar-${kind}`}
      x={x}
      y={y}
      width={Math.max(width, height)}
      height={height}
      rx={height / 2}
    />
  );
}

function ExtendedBolusMark({ boluses, currentTime, startTime }) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot || !boluses.length) return null;

  return (
    <g pointerEvents="none" aria-hidden="true">
      {boluses.map((bolus) => {
        const startX = xScale(Math.max(bolus.start, startTime));
        const endX = xScale(Math.min(bolus.end, currentTime));
        // The scale has no size on the first render
        if (!Number.isFinite(endX - startX)) return null;
        return (
          <DurationBar
            key={bolus.start}
            kind="extended"
            x={startX}
            y={plot.y + plot.height}
            width={endX - startX}
          />
        );
      })}
    </g>
  );
}

function glucosePointColor(value) {
  if (value < GLUCOSE_TARGET.low) return 'var(--danger)';
  if (value > GLUCOSE_TARGET.high) return 'var(--warning)';
  return 'var(--success)';
}

// The hover dot every series shares, filled with that series' color.
function hoverDot(fill, shows = () => true) {
  const HoverDot = (props) =>
    shows(props) ? (
      <circle
        cx={props.cx}
        cy={props.cy}
        r={GLUCOSE_CHART.hoverDot.radius}
        fill={typeof fill === 'function' ? fill(props) : fill}
        stroke="var(--surface)"
        strokeWidth={GLUCOSE_CHART.hoverDot.strokeWidth}
      />
    ) : (
      <g />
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
  return formatTimeRange(start, stop);
}

// Delivered units, and the requested units when it was stopped early
function extendedAmount({ insulin, requested }) {
  return requested === null
    ? `${formatInsulinUnits(insulin)} u`
    : `${formatInsulinUnits(insulin)} of ${formatInsulinUnits(requested)} u (Cancelled)`;
}

function extendedBolusHeading(bolus) {
  const requested = bolus.active
    ? bolus.insulin
    : (bolus.requested ?? bolus.insulin);
  const total = (bolus.now ?? 0) + requested;
  const duration =
    bolus.start === null
      ? ''
      : ` over ${formatSpanMinutes((bolus.end - bolus.start) / 60000)}`;
  return `Extended Bolus: ${formatInsulinUnits(total)} ${INSULIN_UNIT}${duration}`;
}

// "Insulin Stop: Pump Alarm (Occlusion)", its times, then any fills
function insulinStopLines(stop) {
  // A stop the pump gives no cause for is the user's.
  const cause = INSULIN_STOP.causes[stop.cause ?? 'manual'];
  // The pump's own suspend for a low is an Auto Suspend too.
  const label =
    stop.cause === 'lowSuspend' ? AUTOMATIC_PAUSE.label : INSULIN_STOP.label;
  const title = `${label}: ${cause}`;
  const from = formatClockTime(new Date(stop.start));
  return [
    stop.alarm ? `${title} (${stop.alarm})` : title,
    stop.end === null
      ? `Since ${from}`
      : formatTimeRange(from, formatClockTime(new Date(stop.end))),
    ...stop.fills.map(({ kind, units }) =>
      [
        INSULIN_STOP.fills[kind],
        units !== null && `${formatInsulinUnits(units)} ${INSULIN_UNIT}`,
      ]
        .filter(Boolean)
        .join(' '),
    ),
  ];
}

function tempBasalRate(rate, period) {
  const percent = tempBasalPercent(period);
  return `${formatInsulinRate(rate)} u/hr${percent ? ` (${percent})` : ''}`;
}

function ChartTooltip({ active, payload, rises = [] }) {
  if (!active || !payload?.length) return null;
  const reading = payload[0].payload;
  const meal = mealAt(rises, reading.chartTime);
  const [riseHeading, riseValue] = meal ? peakLabel(meal) : [];
  const time = reading.timestamp
    ? formatClockTime(reading.timestamp)
    : reading.time;
  // A stop for a cartridge change already lists its fills.
  const changes = (reading.changes ?? []).filter(
    (change) =>
      change.kind !== 'cartridge' || reading.insulinStop?.cause !== 'cartridge',
  );
  const extendedBolus = reading.extendedBolus;
  const extendedRequested = extendedBolus
    ? extendedBolus.active
      ? extendedBolus.insulin
      : (extendedBolus.requested ?? extendedBolus.insulin)
    : null;
  const extendedDelivered = extendedBolus
    ? extendedBolus.active
      ? extendedBolusDeliveredAt(extendedBolus, reading.chartTime)
      : extendedBolus.insulin
    : null;

  return (
    <div className="tooltip chart-tooltip">
      <span>{time}</span>
      {reading.value != null && (
        <strong>
          {reading.value.toFixed(1)} <small>mmol/L</small>
        </strong>
      )}
      {changes.map((change) => (
        <small key={`${change.kind}-${change.time}`}>
          {PUMP_CHANGE.kinds[change.kind].label}:{' '}
          {formatClockTime(new Date(change.time))}
          {change.details.map((line) => (
            <Fragment key={line}>
              <br />
              {line}
            </Fragment>
          ))}
        </small>
      ))}
      {meal && (
        <small className="chart-tooltip-rise">
          {riseHeading}
          {riseValue && (
            <>
              <br />
              {riseValue}
            </>
          )}
        </small>
      )}
      <div>
        {reading.basalRate !== null &&
          reading.basalRate !== undefined &&
          (reading.insulinStop ? (
            insulinStopLines(reading.insulinStop).map((line, index) => (
              <small key={line}>
                {index > 0 && <br />}
                {line}
              </small>
            ))
          ) : reading.automaticPause ? (
            <small>
              {AUTOMATIC_PAUSE.label}: {periodTimes(reading.automaticPause)}
            </small>
          ) : reading.tempBasal ? (
            <>
              <small>
                Temp Basal:{' '}
                {tempBasalRate(reading.basalRate, reading.tempBasal)}
              </small>
              <br />
              <small>Start/Stop: {periodTimes(reading.tempBasal)}</small>
            </>
          ) : (
            <small>Basal: {formatInsulinRate(reading.basalRate)} u/hr</small>
          ))}
      </div>
      <div>
        {reading.manualBolus !== null && reading.manualBolus !== undefined && (
          <small>
            {INSULIN_BOLUS_LABEL.manual.one}:{' '}
            {formatInsulinUnits(reading.manualBolus)} {INSULIN_UNIT}
          </small>
        )}
      </div>
      {reading.activity && (
        <small>
          {reading.activity.label}: {periodTimes(reading.activity)}
        </small>
      )}
      {reading.carbs != null && (
        <div>
          <small>
            Carbs: {reading.carbs} {MEAL_CARB_UNIT}
          </small>
        </div>
      )}
      {reading.extendedNowBolus != null && !extendedBolus && (
        <div>
          <small>
            Upfront: {formatInsulinUnits(reading.extendedNowBolus)}{' '}
            {INSULIN_UNIT} delivered
          </small>
        </div>
      )}
      <div>
        {reading.autoCorrectionBolus !== null &&
          reading.autoCorrectionBolus !== undefined && (
            <small>
              {INSULIN_BOLUS_LABEL.automatic.one}:{' '}
              {formatInsulinUnits(reading.autoCorrectionBolus)} {INSULIN_UNIT}
            </small>
          )}
      </div>
      {extendedBolus && (
        <div>
          <small>{extendedBolusHeading(extendedBolus)}</small>
          {extendedBolus.start !== null && (
            <>
              <br />
              <small>
                {`(${formatTimeRange(
                  formatClockTime(new Date(extendedBolus.start)),
                  formatClockTime(new Date(extendedBolus.end)),
                )})`}
              </small>
            </>
          )}
          {extendedBolus.now !== null && (
            <>
              <br />
              <small>
                Upfront: {formatInsulinUnits(extendedBolus.now)} {INSULIN_UNIT}{' '}
                delivered
              </small>
            </>
          )}
          <br />
          <small>
            Extended: {extendedBolus.active && '~'}
            {formatInsulinUnits(extendedDelivered)} of{' '}
            {formatInsulinUnits(extendedRequested)} {INSULIN_UNIT} delivered
          </small>
        </div>
      )}
      {reading.insulinOnBoard != null && (
        <small>
          {INSULIN_ON_BOARD.label}: {formatInsulinUnits(reading.insulinOnBoard)}{' '}
          {INSULIN_UNIT}
        </small>
      )}
    </div>
  );
}

export default function GlucoseChart({
  data,
  treatmentData = [],
  // From insulinOnBoardRecords
  insulinOnBoard = [],
  activities = [],
  rangeHours = 24,
  // The basal panel needs a pump connection; without one it isn't drawn.
  showInsulin = false,
  endTime = data.at(-1)?.timestamp ?? new Date(),
}) {
  const [profiles, setProfiles] = useState([]);
  const chartRef = useRef(null);
  const fadeId = useId().replace(/\W/g, '');
  const glucoseFill = `${fadeId}-glucose`;
  const basalFill = `${fadeId}-basal`;
  const tempBasalFill = `${fadeId}-temp-basal`;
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

  const extendedPeriods = extendedBoluses(treatmentData).filter(
    (b) => b.start !== null,
  );

  const startTime = endTime.getTime() - rangeHours * 60 * 60 * 1000;
  const periods = activityPeriods(activities);
  const tempBasals = tempBasalPeriods(treatmentData, profiles)
    .filter((period) => period.end >= startTime && period.start <= endTime)
    .map((period) => ({
      ...period,
      ongoing: period.end >= endTime.getTime() - TEMP_BASAL.maxGapMs,
    }));
  const changes = pumpChanges(
    treatmentData,
    settingsHistory(profiles).changes,
  ).filter(
    (change) => change.time >= startTime && change.time <= endTime.getTime(),
  );
  const chartPoints = mergeTreatments(
    addChanges(data, changes),
    treatmentData,
  ).map((reading) => ({
    ...reading,
    chartTime: reading.timestamp.getTime(),
    tempBasal: tempBasalAt(tempBasals, reading.timestamp.getTime()),
    activity: activityAt(periods, reading.timestamp.getTime()),
    insulinOnBoard: insulinOnBoardAt(
      insulinOnBoard,
      reading.timestamp.getTime(),
    ),
  }));
  const treatmentPoints = treatmentChartPoints(
    treatmentData,
    startTime,
    endTime.getTime(),
  ).map((point) => ({
    ...point,
    tempBasal: tempBasalAt(tempBasals, point.chartTime),
    activity: activityAt(periods, point.chartTime),
  }));
  const rises = mealRises(data, treatmentData, { now: endTime }).filter(
    (meal) => meal.time >= startTime && meal.time <= endTime.getTime(),
  );
  // The newest reading, not a point added for a change
  const lastIndex = chartPoints.findLastIndex((point) => point.value != null);
  const tickValues = axisTicks(startTime, endTime.getTime(), rangeHours);
  const compact = chartWidth > 0 && chartWidth < GLUCOSE_CHART.compactBelow;
  const axisWidth = GLUCOSE_CHART.axisWidth[compact ? 'compact' : 'full'];
  const { bolusMarker } = GLUCOSE_CHART;
  const visibleActivities = periods.filter(
    (period) => period.end > startTime && period.start < endTime.getTime(),
  );
  // Sleep and Exercise get their own row, above the bolus icons.
  const activityRow = visibleActivities.length ? bolusMarker.iconSize + 4 : 0;
  // Both panels share one plot area, so readings and basal line up in time.
  const glucoseMargin = { top: 10, right: 34, bottom: 0, left: 8 };
  const basalMargin = {
    ...glucoseMargin,
    top: activityRow,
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
  const visibleExtendedPeriods = extendedPeriods.filter(
    (period) => period.end > startTime && period.start < endTime.getTime(),
  );
  const activeExtendedPeriods = visibleExtendedPeriods.filter(
    (period) =>
      period.active &&
      period.start <= endTime.getTime() &&
      endTime.getTime() <= period.end,
  );
  const extendedChartDescription = activeExtendedPeriods
    .map((period) => describeExtendedBolus(period, endTime.getTime()))
    .join('');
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
        aria-label={`${describeChart(data, rangeHours, rises, changes)}${extendedChartDescription}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartPoints}
            margin={glucoseMargin}
            accessibilityLayer>
            <defs>
              <FadeFill
                id={glucoseFill}
                from="var(--success-blend)"
                opacity={GLUCOSE_CHART.fade.glucose}
              />
            </defs>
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

            {/* This tooltip can overlap the basal panel, which renders afterward. */}
            <Tooltip
              content={<ChartTooltip rises={rises} />}
              wrapperStyle={{ zIndex: 1 }}
              // Keeps the tooltip on a change that has no reading
              filterNull={false}
            />

            <MealRises rises={rises} />
            <ChangeMarks changes={changes} rises={rises} />
            <ExtendedBolusMark
              boluses={activeExtendedPeriods}
              currentTime={endTime.getTime()}
              startTime={startTime}
            />

            {/* Glucose Area */}
            <Area
              yAxisId="glucose"
              type="linear"
              dataKey="value"
              stroke="none"
              fill={`url(#${glucoseFill})`}
              fillOpacity={1}
              baseValue={GLUCOSE_TARGET.low}
              isAnimationActive={true}
              activeDot={hoverDot(
                (props) => glucosePointColor(props.payload.value),
                (props) => props.payload.value != null,
              )}
              dot={(props) =>
                props.payload.value == null ? (
                  <g key={props.index} />
                ) : (
                  <circle
                    key={props.index}
                    cx={props.cx}
                    cy={props.cy}
                    r={
                      props.index === lastIndex
                        ? GLUCOSE_CHART.hoverDot.radius
                        : 2.6
                    }
                    fill={glucosePointColor(props.payload.value)}
                    stroke={
                      props.index === lastIndex ? 'var(--surface)' : 'none'
                    }
                    strokeWidth={
                      props.index === lastIndex
                        ? GLUCOSE_CHART.hoverDot.strokeWidth
                        : 0
                    }
                  />
                )
              }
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
            .join('')}${visibleActivities
            .map((period) => ` ${period.label}: ${periodTimes(period)}.`)
            .join('')}${visibleExtendedPeriods
            .map((period) =>
              period.active
                ? describeExtendedBolus(period, endTime.getTime())
                : ` Extended Bolus (Later) ${extendedAmount(period)}: ${periodTimes(period)}.`,
            )
            .join('')}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={treatmentPoints}
              margin={basalMargin}
              accessibilityLayer>
              <defs>
                <FadeFill
                  id={basalFill}
                  from="var(--basal)"
                  to="var(--info)"
                  opacity={GLUCOSE_CHART.fade.basal}
                />
                <FadeFill
                  id={tempBasalFill}
                  from="var(--basal-temp)"
                  opacity={GLUCOSE_CHART.fade.basal}
                />
              </defs>
              <YAxis
                domain={[0, maxBasal]}
                allowDataOverflow
                width={axisWidth}
                hide
              />
              <Tooltip content={<ChartTooltip rises={rises} />} />

              {/* Extended Bolus Delivery, in the bolus icon row */}
              {visibleExtendedPeriods.map((period) => (
                <ReferenceArea
                  key={period.end}
                  x1={Math.max(period.start, startTime)}
                  x2={Math.min(period.end, endTime.getTime())}
                  shape={({ x, y, width }) => (
                    <DurationBar
                      kind="extended"
                      x={x}
                      y={y + (bolusMarker.iconSize - bolusMarker.barHeight) / 2}
                      width={width}
                    />
                  )}
                />
              ))}

              {/* Sleep and Exercise, as a bar over the time each was on */}
              {visibleActivities.map((period) => (
                <ReferenceArea
                  key={period.start}
                  x1={Math.max(period.start, startTime)}
                  x2={Math.min(period.end, endTime.getTime())}
                  shape={({ x, y, width }) => {
                    const top = y - activityRow;
                    const barStart = bolusMarker.iconSize + 4;
                    return (
                      <g>
                        <Icon
                          aria-hidden="true"
                          name={period.icon}
                          size={bolusMarker.iconSize}
                          color="var(--secondary)"
                          x={x}
                          y={top}
                        />
                        {width > barStart && (
                          <DurationBar
                            kind="activity"
                            x={x + barStart}
                            y={
                              top +
                              (bolusMarker.iconSize - bolusMarker.barHeight) / 2
                            }
                            width={width - barStart}
                          />
                        )}
                      </g>
                    );
                  }}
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
                    insulinStop,
                  } = props.payload;
                  const stopStart =
                    insulinStop?.start === props.payload.chartTime;
                  // Without a start, an extended part shows where it finished.
                  const extendedEnd =
                    extendedBolus?.start === null &&
                    extendedBolus.end === props.payload.chartTime;
                  const extendedStart =
                    extendedBolus?.start === props.payload.chartTime;
                  const userBolus =
                    manualBolus > 0 || extendedNowBolus > 0 || extendedStart;
                  if (
                    !userBolus &&
                    !autoCorrectionBolus &&
                    !extendedEnd &&
                    !stopStart
                  )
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
                    stopStart && {
                      name:
                        insulinStop.cause === 'cartridge' ? 'Syringe' : 'Pause',
                      color: 'var(--danger)',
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
                          y={basalMargin.top}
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
                fill={`url(#${basalFill})`}
                fillOpacity={1}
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
                fill={`url(#${tempBasalFill})`}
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
