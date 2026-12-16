import { useEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

const COPY = Object.freeze({
  back: 'Previous',
  forward: 'Next',
});

const BUTTONS = Object.freeze([
  { direction: -1, label: COPY.back, icon: 'ChevronLeft', at: 'start' },
  { direction: 1, label: COPY.forward, icon: 'ChevronRight', at: 'end' },
]);

// Share of the visible width each button press scrolls; snap points settle
// it on the nearest item.
const STEP = 0.8;

// A row of list items that scrolls sideways when they don't fit. Edges fade
// where more items wait, with a Previous or Next button in a gutter beside
// each edge. Touch, trackpad and keyboard focus scroll the row itself.
// `className` goes on the list, which lays out the items.
export default function Scroller({ className = '', children }) {
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const update = () => {
      const { clientWidth, scrollLeft, scrollWidth } = list;
      setEdges({
        start: scrollLeft <= 1,
        end: scrollLeft + clientWidth >= scrollWidth - 1,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, []);

  const scroll = (direction) => {
    const list = listRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    list.scrollBy({
      left: direction * list.clientWidth * STEP,
      behavior: reduce.matches ? 'auto' : 'smooth',
    });
  };
  const overflows = !(edges.start && edges.end);

  return (
    <div className="scroller" data-overflows={overflows || undefined}>
      <ul
        className={`scroller-list ${className}`.trim()}
        data-start={edges.start || undefined}
        data-end={edges.end || undefined}
        ref={listRef}>
        {children}
      </ul>
      {overflows &&
        BUTTONS.map(({ direction, label, icon, at }) => (
          <Tooltip key={at} align={at}>
            <Button
              variant="secondary"
              size="sm"
              className="scroller-button"
              data-at={at}
              aria-label={label}
              disabled={edges[at]}
              onClick={() => scroll(direction)}>
              <Icon name={icon} size={18} aria-hidden="true" />
            </Button>
          </Tooltip>
        ))}
    </div>
  );
}
