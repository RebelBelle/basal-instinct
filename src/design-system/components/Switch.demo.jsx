import { useState } from 'react';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { formatShortHours } from '../../lib/dateFormatters.js';

export const name = 'Switch';
export const description =
  'Segmented controls for picking a view or range, and toggle switches for on/off states.';
export const usage = `import ThemeToggle from './components/ThemeToggle.jsx';

<div className="range-switch" role="group" aria-label="Chart Hours">
  <button type="button" className="active" aria-pressed="true">3h</button>
  <button type="button" aria-pressed="false">6h</button>
</div>

<ThemeToggle />`;

const SWITCHES = [
  { label: 'Chart Hours', options: [3, 6, 12, 24].map(formatShortHours) },
  { label: 'Summary Period', options: ['Today', '7d', '14d', '30d', '90d'] },
];

function Switch({ label, options }) {
  const [selected, setSelected] = useState(options[0]);

  return (
    <div className="range-switch" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          aria-pressed={option === selected}
          className={option === selected ? 'active' : undefined}
          key={option}
          onClick={() => setSelected(option)}
          type="button">
          {option}
        </button>
      ))}
    </div>
  );
}

export default function SwitchDemo() {
  return (
    <div className="demo-row">
      {SWITCHES.map((item) => (
        <Switch key={item.label} {...item} />
      ))}
      <ThemeToggle />
    </div>
  );
}
