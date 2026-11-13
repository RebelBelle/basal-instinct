import { useState } from 'react';
import Input from '../../components/Input.jsx';
import MetricSummary from '../../components/MetricSummary.jsx';

export const name = 'Metric Summary';
export const section = 'site';
export const description =
  "Summarizes the day's glucose readings in one Today card: Time in Range beside the average, highest and lowest readings. Choose a state to preview it with or without readings.";

const today = new Date();
const at = (hours, minutes) => new Date(today).setHours(hours, minutes, 0, 0);

const SAMPLE_SUMMARY = {
  readings: Array.from({ length: 214 }),
  inRange: 0.82,
  average: 7.4,
  highest: { value: 11.6, timestamp: new Date(at(8, 35)) },
  lowest: { value: 4.1, timestamp: new Date(at(3, 50)) },
};

const STATES = {
  populated: { label: 'Populated', summary: SAMPLE_SUMMARY },
  empty: { label: 'No Readings', summary: null },
};

export default function MetricSummaryDemo() {
  const [state, setState] = useState('populated');

  return (
    <div className="input-demo">
      <Input
        label="Metric Summary State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <MetricSummary summary={STATES[state].summary} />
    </div>
  );
}
