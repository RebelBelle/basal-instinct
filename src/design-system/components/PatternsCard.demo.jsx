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

// One of each kind of pattern, so the cards can be judged together
const day = (date, hour = 12) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - 20 + date, hour);
const bolusSetting = (group, setting, direction, counts) => ({
  id: `every-${group}`,
  kind: 'bolus-setting',
  window: { days: 30 },
  values: {
    group,
    setting,
    direction,
    segment: { start: 11 * 3600, end: 17 * 3600 },
    times: [day(1), day(19)],
    ...counts,
  },
});
const daily = (values) => values.map((inRange) => ({ inRange, below: 0.02 }));
const settingsPeriod = (start, inRange, shares) => ({
  inRange,
  below: 0.02,
  start: day(start),
  end: day(start + shares.length),
  days: shares.length,
  daily: daily(shares),
});
const everySettingsOutcome = {
  id: 'every-settings',
  kind: 'settings-outcome',
  status: 'ready',
  verdict: 'better',
  window: { start: day(8), end: day(8) },
  values: {
    ranges: [{ name: 'carbRatio' }],
    dia: null,
    profile: null,
    parts: [{ id: 'afternoon' }],
    before: settingsPeriod(1, 0.58, [0.52, 0.66, 0.49, 0.6, 0.55, 0.7, 0.54]),
    after: settingsPeriod(9, 0.72, [0.68, 0.8, 0.66, 0.74, 0.7, 0.78, 0.69]),
  },
};
const everyPattern = {
  today: [
    {
      id: 'every-boluses',
      kind: 'bolus-outcomes',
      window: { start: day(20, 8), end: day(20, 15) },
      sampleSize: 3,
      values: {
        wentLow: 0,
        stillHigh: 2,
        backInRange: 1,
        withCarbs: true,
        times: [day(20, 8), day(20, 12)],
      },
    },
    {
      id: 'every-rise',
      kind: 'unlogged-rise',
      window: { start: day(20, 14), end: day(20, 15) },
      values: {
        from: 6,
        to: 11,
        curve: [6, 6, 6.1, 6.8, 7.9, 9, 10, 10.8, 11, 11],
      },
    },
  ],
  lately: [
    ...patterns.lately,
    {
      id: 'every-basal',
      kind: 'basal-check',
      window: { days: 14 },
      values: {
        days: 14,
        direction: 'high',
        high: 5,
        low: 0,
        windows: 9,
        typicalDrift: 2.1,
        curve: [6.4, 6.6, 7, 7.5, 7.9, 8.2, 8.4, 8.5],
      },
    },
    {
      id: 'every-extended',
      kind: 'extended-meals',
      window: { days: 90 },
      values: {
        days: 90,
        rise: 'lower',
        peak: 'later',
        extended: {
          meals: 6,
          rise: 3.2,
          minutesToPeak: 130,
          carbs: 50,
          curve: [6, 6.8, 7.6, 8.4, 9, 9.3, 9.2, 8.8, 8.4, 8, 7.8, 7.6],
        },
        other: {
          meals: 6,
          rise: 4.5,
          minutesToPeak: 75,
          carbs: 48,
          curve: [6, 8, 9.8, 10.6, 10.4, 9.6, 8.8, 8, 7.6, 7.2, 7, 6.8],
        },
      },
    },
    bolusSetting('meal', 'carbRatio', 'high', {
      high: 7,
      low: 0,
      boluses: 12,
    }),
    bolusSetting('correction', 'correctionFactor', 'low', {
      high: 0,
      low: 4,
      boluses: 12,
    }),
  ],
  pumpSyncedAt: now,
};

const STATES = {
  ready: { label: 'Patterns Found', state: 'ready', patterns },
  every: {
    label: 'Every Pattern',
    state: 'ready',
    patterns: everyPattern,
    settingsOutcome: everySettingsOutcome,
  },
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
        settingsOutcome={current.settingsOutcome}
        now={now}
        onConnect={() => {}}
      />
    </div>
  );
}
