import { useId } from 'react';

const percent = (share) => `${Math.round(share * 100)}%`;

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function Ring({ share, tone }) {
  const gradient = useId();

  return (
    <span className={`patterns-ring patterns-tone-${tone}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <linearGradient id={gradient} x2="1" y2="1">
          <stop />
          <stop offset="1" />
        </linearGradient>
        <circle cx="50" cy="50" r={RADIUS} />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          stroke={`url(#${gradient})`}
          strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span>{percent(share)}</span>
    </span>
  );
}

function Axis({ ends }) {
  return (
    <span className="patterns-axis">
      {ends.map((end, index) => (
        <span key={index}>{end}</span>
      ))}
    </span>
  );
}

// One bar per hour of the day, the pattern's hours in its color
function Hours({ chart, tone }) {
  const { shares, highlight, ends, label } = chart;
  return (
    <>
      <div className="patterns-hours" role="img" aria-label={label}>
        {shares.map((share, hour) => (
          <span
            className={
              highlight.some(([from, to]) => hour >= from && hour < to)
                ? `patterns-tone-${tone}`
                : undefined
            }
            data-empty={share === null || undefined}
            key={hour}
            style={{ '--hour-share': share ?? 0 }}
          />
        ))}
      </div>
      <Axis ends={ends} />
    </>
  );
}

// Before and after, the taller of the two at full height
function Bars({ shares, tone }) {
  const top = Math.max(...shares) || 1;
  return (
    <span className="patterns-bars" aria-hidden="true">
      {shares.map((share, index) => (
        <span
          className={index ? `patterns-tone-${tone}` : undefined}
          key={index}
          style={{ '--bar-share': share / top }}
        />
      ))}
    </span>
  );
}

// A pattern's sentence with its chart: a ring for how often, two bars for
// before and after, hourly bars for when, a big number for a rise
export default function PatternFigure({ chart, tone, children }) {
  if (chart?.type === 'ring' || chart?.type === 'bars')
    return (
      <div className="patterns-figure patterns-figure-side">
        {chart.type === 'ring' ? (
          <Ring share={chart.share} tone={tone} />
        ) : (
          <Bars shares={chart.shares} tone={tone} />
        )}
        {children}
      </div>
    );
  return (
    <div className="patterns-figure">
      {children}
      {chart?.type === 'number' && (
        <p className="patterns-number-figure">
          <strong className={`patterns-tone-${tone}`}>{chart.value}</strong>{' '}
          {chart.unit}
          <span>{chart.caption}</span>
        </p>
      )}
      {chart?.type === 'hours' && <Hours chart={chart} tone={tone} />}
    </div>
  );
}
