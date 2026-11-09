import { useState } from 'react';
import Input from '../../components/Input.jsx';
import MetricSummary from '../../components/MetricSummary.jsx';
import { GLUCOSE_DAY_PARTS } from '../../config/glucose.js';

export const name = 'Time in Range Breakdown';
export const section = 'site';
export const description =
  'The Time in Range card shows how each part of the day contributed to the total. Choose a state to preview it at different times of day.';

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

const STATES = {
  fullDay: {
    label: 'Full Day',
    summary: summary(0.82, 288),
    dayParts: dayParts([0.94, 0.61, 0.85, 0.88]),
  },
  midday: {
    label: 'Midday',
    summary: summary(0.79, 150),
    dayParts: dayParts([0.94, 0.68, 'upcoming', 'upcoming']),
  },
  steady: {
    label: 'Steady Day',
    summary: summary(0.91, 288),
    dayParts: dayParts([0.96, 0.84, 0.9, 0.93]),
  },
  missingReadings: {
    label: 'Missing Readings',
    summary: summary(0.76, 200),
    dayParts: dayParts([null, 0.58, 0.83, 0.88]),
  },
};

export default function TimeInRangeBreakdownDemo() {
  const [state, setState] = useState('fullDay');
  const current = STATES[state];

  return (
    <div className="input-demo">
      <Input
        label="Breakdown State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <MetricSummary summary={current.summary} dayParts={current.dayParts} />
    </div>
  );
}
