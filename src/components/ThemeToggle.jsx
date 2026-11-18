import { useEffect, useState } from 'react';
import {
  applyTheme,
  readStoredTheme,
  storeTheme,
  systemTheme,
  watchSystemTheme,
} from '../lib/theme.js';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

// A sun-and-moon switch. Until it is first used it follows the device
// setting; after that it keeps the reader's own choice.
export default function ThemeToggle() {
  const [theme, setTheme] = useState(() => readStoredTheme() ?? systemTheme());
  const [chosen, setChosen] = useState(() => readStoredTheme() !== null);
  const dark = theme === 'dark';

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (chosen) return undefined;
    return watchSystemTheme(setTheme);
  }, [chosen]);

  function toggle() {
    const next = dark ? 'light' : 'dark';
    storeTheme(next);
    setChosen(true);
    setTheme(next);
  }

  return (
    <Tooltip align="end" side="bottom">
      <button
        type="button"
        className="theme-toggle"
        data-dark={dark || undefined}
        aria-label={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        onClick={toggle}>
        <span className="theme-toggle-track" aria-hidden="true">
          <span className="theme-toggle-thumb">
            <Icon name={dark ? 'Moon' : 'Sun'} size={14} strokeWidth={2.4} />
          </span>
        </span>
      </button>
    </Tooltip>
  );
}
