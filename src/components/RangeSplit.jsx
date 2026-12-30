import { GLUCOSE_TARGET } from '../config/glucose.js';

const COPY = Object.freeze({
  label: 'Time by Range',
  below: (low) => `Below ${low}`,
  inRange: 'In Range',
  above: (high) => `Above ${high}`,
});

const RANGES = Object.freeze(['below', 'in-range', 'above']);
const SHARE_KEY = Object.freeze({
  below: 'below',
  'in-range': 'inRange',
  above: 'above',
});

const RANGE_TONE = Object.freeze({
  below: 'danger',
  'in-range': 'success',
  above: 'warning',
});

// The bar alone, one segment per range with a share, so other summaries
// such as the part-of-day strip can show the same split.
export function RangeSplitBar({ shares }) {
  return (
    <span className="range-split-bar" aria-hidden="true">
      {RANGES.filter((id) => shares[SHARE_KEY[id]] > 0).map((id) => (
        <span
          className={`range-split-segment tone-${RANGE_TONE[id]}`}
          data-range={id}
          key={id}
          style={{ '--range-share': shares[SHARE_KEY[id]] }}
        />
      ))}
    </span>
  );
}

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
      <RangeSplitBar shares={shares} />
      <ul className="range-split-parts" aria-label={COPY.label}>
        {parts.map((part) => (
          <li className="range-split-part" key={part.id}>
            <i
              className={`icon-legend ${RANGE_TONE[part.id]}`}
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
