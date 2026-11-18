import { cloneElement, isValidElement, useId, useState } from 'react';

// Runs each handler in turn, so a wrapped button keeps its own.
function chain(...handlers) {
  return (event) => handlers.forEach((handler) => handler?.(event));
}

// Names an icon-only button. The bubble repeats the button's aria-label, so
// it is hidden from screen readers, which already read the label. It shows
// on mouse hover and keyboard focus only: a tap just runs the action.
function ButtonTooltip({ content, align, side, children }) {
  const [open, setOpen] = useState(false);
  const { props } = children;
  const text = content ?? props['aria-label'];

  return cloneElement(
    children,
    {
      className: [props.className, 'tooltip-host'].filter(Boolean).join(' '),
      'data-align': align,
      'data-side': side,
      'data-open': open || undefined,
      onPointerEnter: chain(props.onPointerEnter, (event) => {
        if (event.pointerType !== 'touch') setOpen(true);
      }),
      onPointerLeave: chain(props.onPointerLeave, () => setOpen(false)),
      onPointerDown: chain(props.onPointerDown, () => setOpen(false)),
      onFocus: chain(props.onFocus, (event) => {
        if (event.currentTarget.matches(':focus-visible')) setOpen(true);
      }),
      onBlur: chain(props.onBlur, () => setOpen(false)),
      onKeyDown: chain(props.onKeyDown, (event) => {
        if (event.key === 'Escape') setOpen(false);
      }),
    },
    props.children,
    <span className="tooltip" aria-hidden="true">
      {text}
    </span>,
  );
}

// Short text in a bubble, in one of two modes:
// - Wrapping a button element (no `label`): the button keeps its own action
//   and the bubble names it, defaulting to its aria-label. See ButtonTooltip.
// - Otherwise a trigger of its own that opens on hover, keyboard focus, or
//   tap. The text stays in the DOM so the trigger, and any control that
//   lists `id` in aria-describedby, can still be described by it.
// Escape closes either (WCAG 1.4.13). `align="start"` or `"end"` lines the
// bubble up with the trigger's left or right edge, and `side="bottom"` opens it below, for triggers
// near the top or right of the page.
export default function Tooltip({
  id,
  content,
  label,
  align = 'center',
  side = 'top',
  className = '',
  children,
}) {
  const fallbackId = useId();
  const tipId = id ?? fallbackId;
  const [open, setOpen] = useState(false);

  if (label === undefined && isValidElement(children))
    return (
      <ButtonTooltip content={content} align={align} side={side}>
        {children}
      </ButtonTooltip>
    );

  return (
    <span
      className={['tooltip-anchor', className].filter(Boolean).join(' ')}
      data-align={align}
      data-side={side}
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
