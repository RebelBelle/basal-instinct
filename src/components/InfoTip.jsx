import { useState } from 'react';
import Icon from './Icon.jsx';

// A small info button that shows short help text in a bubble. It opens on
// hover, keyboard focus, or tap, and Escape closes it (WCAG 1.4.13). The text
// stays in the DOM so the button, and any control that lists `id` in
// aria-describedby, can still be described by it.
export default function InfoTip({ id, label, children }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="info-tip"
      data-open={open || undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="info-tip-trigger"
        aria-label={label}
        aria-describedby={id}
        onClick={() => setOpen((current) => !current)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}>
        <Icon name="Info" size={16} strokeWidth={2.2} />
      </button>
      <span className="info-tip-bubble" id={id} role="tooltip">
        {children}
      </span>
    </span>
  );
}
