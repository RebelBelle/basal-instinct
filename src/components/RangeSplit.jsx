import { GLUCOSE_TARGET } from '../config/glucose.js';

const COPY = Object.freeze({
  label: 'Time by Range',
  below: (low) => `Below ${low}`,
  inRange: 'In Range',
  above: (high) => `Above ${high}`,
});

const LEGEND_STATE = Object.freeze({
  below: 'danger',
  'in-range': 'success',
  above: 'warning',
});

// One bar in three state segments, with each range's value labelled below.
// `shares` holds below, inRange and above as fractions of readings;
// `formatShare` turns a part into the value shown, a percentage or a time.
export default function RangeSplit({ shares, formatShare }) {
  const parts = [
    {
      id: 'below',
      label: COPY.below(GLUCOSE_TARGET.low.toFixed(1)),
      share: shares.below,
    },
    { id: 'in-range', label: COPY.inRange, share: shares.inRange },
    {
      id: 'above',
      label: COPY.above(GLUCOSE_TARGET.high.toFixed(1)),
      share: shares.above,
    },
  ];

  return (
    <>
      <span className="range-split-bar" aria-hidden="true">
        {parts
          .filter((part) => part.share > 0)
          .map((part) => (
            <span
              className="range-split-segment"
              data-range={part.id}
              key={part.id}
              style={{ '--range-share': part.share }}
            />
          ))}
      </span>
      <ul className="range-split-parts" aria-label={COPY.label}>
        {parts.map((part) => (
          <li className="range-split-part" key={part.id}>
            <i
              className={`icon-legend ${LEGEND_STATE[part.id]}`}
              aria-hidden="true"
            />
            <span className="day-strip-label">{part.label}</span>
            <strong className="day-strip-value">
              {formatShare(part.share)}
            </strong>
          </li>
        ))}
      </ul>
    </>
  );
}
