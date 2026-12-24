import { useState } from 'react';
import ThemeToggle from '../../components/ThemeToggle.jsx';

export const name = 'Switch';
export const description =
  'A pill picks one of a few views. The round toggle switches between light and dark.';

const SWITCHES = [
  { label: 'Chart Hours', options: ['3h', '6h', '12h', '24h'] },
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
