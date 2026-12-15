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
  'One summary card with one window at a time and two faces, switched at its bottom edge. Glucose: Today shows Time in Range with the hours spent below, in and above range and its part-of-day breakdown, beside the average, highest and lowest readings. Longer periods show average daily shares for each part of the day. Insulin & Carbs: total insulin with its basal and bolus shares, beside the number of manual and automatic boluses and Bolus Carbs; Today shows totals so far and each period shows averages per day. With live readings, a switch always offers every period from 7 to 90 days. A period shows a skeleton while history loads, and an empty state while Nightscout is not connected, cannot be reached, or does not go back far enough yet. A period shows numbers only once history covers all of it, and notes when sensor wear is too low to rely on them. Choose a state to preview it.';

const today = new Date();
const at = (hours, minutes) =>
  new Date(new Date(today).setHours(hours, minutes, 0, 0));

// Today's demo days share one low share; the rest of the day runs high.
const TODAY_BELOW = 0.04;

function dayParts(values) {
  return GLUCOSE_DAY_PARTS.map((part, index) => {
    const value = values[index];
    if (value === 'upcoming')
      return { ...part, readingCount: 0, inRange: null, status: 'upcoming' };
    if (value === null)
      return { ...part, readingCount: 0, inRange: null, status: 'empty' };
    return {
      ...part,
      readingCount: 60,
      below: TODAY_BELOW,
      inRange: value,
      above: 1 - value - TODAY_BELOW,
      status: 'available',
    };
  });
}

const summary = (inRange, readingCount) => ({
  readings: Array.from({ length: readingCount }),
  below: TODAY_BELOW,
  inRange,
  above: 1 - inRange - TODAY_BELOW,
  average: 7.4,
  highest: { value: 11.6, timestamp: at(8, 35) },
  lowest: { value: 4.1, timestamp: at(3, 50) },
});

// Sample carbs per day, for the Carbs stat.
const DEMO_DAILY_CARBS = 160;
// Sample insulin per day in units, for the Insulin stat.
const DEMO_DAILY_INSULIN = Object.freeze({
  basal: 23.4,
  bolus: 37.4,
  total: 60.8,
  manualBoluses: 5.2,
  automaticBoluses: 2.1,
});

const periodSummary = ({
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
  averageCarbs: DEMO_DAILY_CARBS,
  averageInsulin: DEMO_DAILY_INSULIN,
  dayParts: dayParts([0.94, 0.61, 0.85, 0.58]),
  enoughData:
    daysCovered >= days && sensorWear >= GLUCOSE_HISTORY.minSensorWear,
});

const { periods: PERIODS } = GLUCOSE_HISTORY;
const LONGEST = PERIODS.at(-1);

// Every period, summarized as if history reached back `historyDays`.
function readyHistory(historyDays, wear = 0.92) {
  return {
    state: 'ready',
    periods: PERIODS.map((days, index) => ({
      days,
      historyDays,
      status: historyDays < days ? 'too-short' : 'ready',
      summary: periodSummary({
        days,
        daysCovered: Math.min(historyDays, days),
        sensorWear: wear,
        inRange: 0.72 + index * 0.01,
        below: 0.03,
        average: 8.4,
      }),
    })),
  };
}

const FULL_HISTORY = readyHistory(LONGEST);

const todayState = (label, inRange, readingCount, parts) => ({
  label,
  summary: summary(inRange, readingCount),
  carbs: DEMO_DAILY_CARBS,
  insulin: DEMO_DAILY_INSULIN,
  dayParts: dayParts(parts),
  history: FULL_HISTORY,
});

const periodState = (label, period, history) => ({ label, period, history });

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
  pumpToday: {
    ...todayState(
      'Insulin & Carbs: Today',
      0.82,
      288,
      [0.94, 0.61, 0.85, 0.88],
    ),
    insulin: Object.freeze({
      basal: 14.2,
      bolus: 21.6,
      total: 35.8,
      manualBoluses: 3,
      automaticBoluses: 2,
    }),
    carbs: 95,
    face: 'pump',
  },
  pumpPeriod: {
    ...periodState(`Insulin & Carbs: ${LONGEST} Days`, LONGEST, FULL_HISTORY),
    face: 'pump',
  },
  enoughData: periodState(
    `${PERIODS[1]} Days: Enough Data`,
    PERIODS[1],
    FULL_HISTORY,
  ),
  almostThere: periodState(
    `${LONGEST} Days: Almost There`,
    LONGEST,
    readyHistory(LONGEST - 4),
  ),
  onItsWay: periodState(
    `${PERIODS[2]} Days: On Its Way`,
    PERIODS[2],
    readyHistory(9),
  ),
  earlyDays: periodState(
    `${PERIODS[0]} Days: First Days`,
    PERIODS[0],
    readyHistory(4),
  ),
  lowWear: periodState(
    `${PERIODS[1]} Days: Low Sensor Wear`,
    PERIODS[1],
    readyHistory(LONGEST, 0.55),
  ),
  noHistoryReadings: periodState(
    `${PERIODS[0]} Days: No Readings`,
    PERIODS[0],
    {
      state: 'ready',
      periods: PERIODS.map((days) => ({
        days,
        historyDays: 0,
        status: 'empty',
        summary: null,
      })),
    },
  ),
  loading: periodState('History: Loading', PERIODS[1], {
    state: 'loading',
    periods: [],
  }),
  notConnected: periodState('History: Not Connected', PERIODS[1], {
    state: 'not-connected',
    periods: [],
  }),
  unavailable: periodState('History: Unavailable', PERIODS[1], {
    state: 'error',
    periods: [],
  }),
};

export default function MetricSummaryDemo() {
  const [state, setState] = useState('fullDay');
  const current = STATES[state];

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
        carbs={current.carbs ?? null}
        insulin={current.insulin ?? null}
        history={current.history ?? null}
        onConnectHistory={() => {}}
        defaultPeriod={current.period}
        defaultFace={current.face}
      />
    </div>
  );
}
