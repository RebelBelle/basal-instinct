import { useState } from 'react';
import Input from '../../components/Input.jsx';
import PatternsCard from '../../components/PatternsCard.jsx';
import { INSULIN_BOLUS_EVENT_TYPE } from '../../config/insulin.js';
import { summarizePatterns } from '../../lib/glucoseAnalytics.js';

export const name = 'Patterns';
export const section = 'site';
export const description =
  'Summary card that spots recurring glucose habits, such as lingering post-meal highs, from recent readings and boluses.';
export const usage = `import PatternsCard from './components/PatternsCard.jsx';

<PatternsCard state="ready" patterns={patterns} now={new Date()} />`;

const HOUR = 60 * 60 * 1000;
const DAYS = 14;

// Two weeks of made-up readings, high every afternoon after a lunch bolus
const now = new Date();
now.setHours(18, 0, 0, 0);
const hourOf = (time) =>
  new Date(time).getHours() + new Date(time).getMinutes() / 60;
const readings = Array.from({ length: DAYS * 288 }, (_, index) => {
  const time = now.getTime() - (DAYS * 288 - 1 - index) * 5 * 60 * 1000;
  const rise = 7 * Math.exp(-((hourOf(time) - 14) ** 2) / 4);
  return { timestamp: new Date(time), value: Number((6 + rise).toFixed(1)) };
});
const boluses = Array.from({ length: DAYS }, (_, index) => ({
  eventType: INSULIN_BOLUS_EVENT_TYPE,
  created_at: new Date(
    now.getTime() - index * 24 * HOUR - 6 * HOUR,
  ).toISOString(),
  insulin: 4,
  carbs: 50,
}));
const patterns = summarizePatterns(readings, boluses, {
  now,
  pumpSyncedAt: now,
});

const STATES = {
  ready: { label: 'Patterns Found', state: 'ready', patterns },
  quiet: {
    label: 'Nothing Stands Out',
    state: 'ready',
    patterns: { today: [], lately: [] },
  },
  loading: { label: 'Loading', state: 'loading' },
  notConnected: { label: 'Not Connected', state: 'not-connected' },
  unavailable: { label: 'Unavailable', state: 'error' },
};

export default function PatternsCardDemo() {
  const [state, setState] = useState('ready');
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
      <PatternsCard
        key={state}
        state={current.state}
        patterns={current.patterns}
        now={now}
        onConnect={() => {}}
      />
    </div>
  );
}
