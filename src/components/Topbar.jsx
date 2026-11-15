import { ROUTES } from '../lib/routes.js';
import Icon from './Icon.jsx';
import ThemeToggle from './ThemeToggle.jsx';

// The one site header: brand link on the left, theme toggle plus any extra
// actions (such as the account menu) on the right.
export default function Topbar({ homeHref = ROUTES.home, onHome, children }) {
  return (
    <header className="topbar">
      <a
        className="brand"
        href={homeHref}
        aria-label="Go Home"
        onClick={onHome}>
        <span className="icon-brand">
          <Icon name="Droplets" size={19} strokeWidth={2.2} />
        </span>
        <span className="name-brand">
          <span className="first-brand">basal</span>
          <span className="last-brand">instinct</span>
        </span>
      </a>
      <div className="top-actions">
        <ThemeToggle />
        {children}
      </div>
    </header>
  );
}
