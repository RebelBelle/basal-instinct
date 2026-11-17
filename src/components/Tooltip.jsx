import { useId, useState } from 'react';

// A trigger that shows short text in a bubble. It opens on hover, keyboard
// focus, or tap, and Escape closes it (WCAG 1.4.13). The text stays in the
// DOM so the trigger, and any control that lists `id` in aria-describedby,
// can still be described by it. `align="end"` lines the bubble up with the
// trigger's right edge, for triggers near a card's right side.
export default function Tooltip({
  id,
  content,
  label,
  align = 'center',
  className = '',
  children,
}) {
  const fallbackId = useId();
  const tipId = id ?? fallbackId;
  const [open, setOpen] = useState(false);

  return (
    <span
      className={['tooltip-anchor', className].filter(Boolean).join(' ')}
      data-align={align}
      data-open={open || undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className="tooltip-trigger"
        aria-label={label}
        aria-describedby={tipId}
        onClick={() => setOpen((current) => !current)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}>
        {children}
      </button>
      <span className="tooltip" id={tipId} role="tooltip">
        {content}
      </span>
    </span>
  );
}
