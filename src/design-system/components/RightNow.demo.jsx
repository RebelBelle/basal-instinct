import { useState } from 'react';
import Input from '../../components/Input.jsx';
import RightNow from '../../components/RightNow.jsx';
import { GLUCOSE_STATES, TREND_STYLES } from '../../config/glucose.js';

export const name = 'Right Now';
export const section = 'site';
export const description =
  'At-a-glance status card highlighting your latest reading, how long it’s held, and its trend direction.';
export const usage = `import RightNow from './components/RightNow.jsx';

<RightNow
  value={6.3}
  state="inRange"
  trend={trend}
  updatedAt={updatedAt}
  ageMinutes={2}
/>`;

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000);

const reading = (value, state, trend, change, age = 2) => ({
  value,
  state,
  trend,
  updatedAt: minutesAgo(age),
  ageMinutes: age,
  details: { change, stretchMinutes: 45 },
});

const STATES = {
  inRange: {
    label: 'In Range',
    ...reading(6.3, GLUCOSE_STATES.inRange, TREND_STYLES.FLAT, 0.1),
  },
  high: {
    label: 'High',
    ...reading(12.4, GLUCOSE_STATES.high, TREND_STYLES.UP, 1.3),
  },
  low: {
    label: 'Low',
    ...reading(3.4, GLUCOSE_STATES.low, TREND_STYLES.DOWN_GENTLE, -0.6),
  },
  stale: {
    label: 'Stale',
    ...reading(6.3, GLUCOSE_STATES.inRange, TREND_STYLES.FLAT, 0, 25),
    isStale: true,
  },
  disconnected: {
    label: 'Connection Lost',
    ...reading(6.3, GLUCOSE_STATES.inRange, TREND_STYLES.FLAT, 0, 25),
    isStale: true,
    onReconnect: () => {},
  },
  empty: {
    label: 'No Readings',
    value: null,
    state: null,
    trend: TREND_STYLES.UNKNOWN,
  },
};

export default function RightNowDemo() {
  const [state, setState] = useState('inRange');
  const current = STATES[state];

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
      <RightNow {...current} />
    </div>
  );
}
