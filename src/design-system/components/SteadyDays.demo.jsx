import { useState } from 'react';
import Input from '../../components/Input.jsx';
import SteadyDays from '../../components/SteadyDays.jsx';
import { GLUCOSE_TIME_IN_RANGE_GOAL } from '../../config/glucose.js';

export const name = 'Steady Days';
export const section = 'site';
export const description =
  'Seven-day score card showing how many days you met your time-in-range goal.';
export const usage = `import SteadyDays from './components/SteadyDays.jsx';

<SteadyDays steadyDays={steadyDays} onConnect={addPump} />`;

// A week ending yesterday; null is a day with too few readings
function week(shares) {
  const days = shares.map((inRange, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (shares.length - index));
    const status =
      inRange === null
        ? 'empty'
        : inRange >= GLUCOSE_TIME_IN_RANGE_GOAL
          ? 'steady'
          : 'missed';
    return { date, inRange, status };
  });
  const missed = days.map(({ status }) => status !== 'steady');
  return {
    days,
    steadyCount: days.filter(({ status }) => status === 'steady').length,
    judgedCount: days.filter(({ status }) => status !== 'empty').length,
    streak: missed.reverse().indexOf(true),
  };
}

const STATES = {
  good: {
    label: 'Good Week',
    steadyDays: week([0.82, 0.64, 0.75, 0.91, 0.58, 0.78, 0.86]),
  },
  quiet: {
    label: 'No Steady Days',
    steadyDays: week([0.52, 0.64, 0.45, 0.6, 0.58, 0.69, 0.55]),
  },
  gaps: {
    label: 'Missing Readings',
    steadyDays: week([0.82, null, null, 0.91, 0.58, 0.78, 0.86]),
  },
  notConnected: { label: 'Not Connected', onConnect: () => {} },
};

export default function SteadyDaysDemo() {
  const [state, setState] = useState('good');
  const { steadyDays, onConnect } = STATES[state];

  return (
    <div className="demo-stack">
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
      <SteadyDays key={state} steadyDays={steadyDays} onConnect={onConnect} />
    </div>
  );
}
