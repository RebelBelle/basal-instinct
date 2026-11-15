import { useState } from 'react';
import Input from '../../components/Input.jsx';
import MetricSummary from '../../components/MetricSummary.jsx';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_HISTORY,
  glucoseManagementIndicator,
} from '../../config/glucose.js';

export const name = 'Metric Summary';
export const section = 'site';
export const description =
  'One summary card with one window at a time. Today shows Time in Range with its part-of-day breakdown beside the average, highest and lowest readings. When Nightscout history is available, a switch adds the Last 14 Days, and the Last 30 Days once history reaches past 14 days. Each period notes when there are too few days or too little sensor wear to rely on the numbers. Choose a state to preview it.';

const today = new Date();
const at = (hours, minutes) =>
  new Date(new Date(today).setHours(hours, minutes, 0, 0));

function dayParts(values) {
  return GLUCOSE_DAY_PARTS.map((part, index) => {
    const value = values[index];
    if (value === 'upcoming')
      return { ...part, readingCount: 0, inRange: null, status: 'upcoming' };
    if (value === null)
      return { ...part, readingCount: 0, inRange: null, status: 'empty' };
    return { ...part, readingCount: 60, inRange: value, status: 'available' };
  });
}

const summary = (inRange, readingCount) => ({
  readings: Array.from({ length: readingCount }),
  inRange,
  average: 7.4,
  highest: { value: 11.6, timestamp: at(8, 35) },
  lowest: { value: 4.1, timestamp: at(3, 50) },
});

const history = ({
  days,
  daysCovered,
  sensorWear,
  inRange,
  below,
  average,
}) => ({
  days,
  daysCovered,
  readingCount: Math.round(daysCovered * 288 * sensorWear),
  below,
  inRange,
  above: 1 - inRange - below,
  average,
  gmi: glucoseManagementIndicator(average),
  sensorWear,
  enoughData:
    daysCovered >= days && sensorWear >= GLUCOSE_HISTORY.minSensorWear,
});

const [SHORT_DAYS, LONG_DAYS] = GLUCOSE_HISTORY.periods;

const ENOUGH_HISTORY = [
  history({
    days: SHORT_DAYS,
    daysCovered: SHORT_DAYS,
    sensorWear: 0.94,
    inRange: 0.72,
    below: 0.03,
    average: 8.4,
  }),
  history({
    days: LONG_DAYS,
    daysCovered: LONG_DAYS,
    sensorWear: 0.92,
    inRange: 0.7,
    below: 0.025,
    average: 8.5,
  }),
];

// Twenty days of history: enough to offer the long period, which notes it
// is still filling in.
const PARTIAL_HISTORY = [
  ENOUGH_HISTORY[0],
  history({
    days: LONG_DAYS,
    daysCovered: 20,
    sensorWear: 0.93,
    inRange: 0.71,
    below: 0.03,
    average: 8.4,
  }),
];

const todayState = (label, inRange, readingCount, parts) => ({
  label,
  summary: summary(inRange, readingCount),
  dayParts: dayParts(parts),
  history: ENOUGH_HISTORY,
});

const historyState = (label, periods, period = SHORT_DAYS, error = false) => ({
  label,
  period,
  history: periods,
  error,
});

const STATES = {
  fullDay: todayState('Today: Full Day', 0.82, 288, [0.94, 0.61, 0.85, 0.88]),
  midday: todayState('Today: Midday', 0.79, 150, [
    0.94,
    0.68,
    'upcoming',
    'upcoming',
  ]),
  steady: todayState('Today: Steady Day', 0.91, 288, [0.96, 0.84, 0.9, 0.93]),
  missingReadings: todayState('Today: Missing Readings', 0.76, 200, [
    null,
    0.58,
    0.83,
    0.88,
  ]),
  noReadings: { label: 'Today: No Readings', summary: null },
  enoughData: historyState(`${SHORT_DAYS} Days: Enough Data`, ENOUGH_HISTORY),
  earlyDays: historyState(`${SHORT_DAYS} Days: Early Days`, [
    history({
      days: SHORT_DAYS,
      daysCovered: 4,
      sensorWear: 0.9,
      inRange: 0.8,
      below: 0.002,
      average: 7.6,
    }),
  ]),
  lowWear: historyState(`${SHORT_DAYS} Days: Low Sensor Wear`, [
    history({
      days: SHORT_DAYS,
      daysCovered: SHORT_DAYS,
      sensorWear: 0.55,
      inRange: 0.66,
      below: 0.05,
      average: 8.9,
    }),
  ]),
  unavailable: historyState(
    `${SHORT_DAYS} Days: Unavailable`,
    [],
    SHORT_DAYS,
    true,
  ),
  longEnough: historyState(
    `${LONG_DAYS} Days: Enough Data`,
    ENOUGH_HISTORY,
    LONG_DAYS,
  ),
  longFilling: historyState(
    `${LONG_DAYS} Days: Filling In`,
    PARTIAL_HISTORY,
    LONG_DAYS,
  ),
};

export default function MetricSummaryDemo() {
  const [state, setState] = useState('fullDay');
  const current = STATES[state];
  const showHistory = Boolean(current.history?.length || current.error);

  return (
    <div className="input-demo">
      <Input
        label="Card State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <MetricSummary
        key={state}
        summary={current.summary ?? null}
        dayParts={current.dayParts}
        showHistory={showHistory}
        historyPeriods={current.history ?? []}
        historyError={current.error}
        defaultPeriod={current.period}
      />
    </div>
  );
}
