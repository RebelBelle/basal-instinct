import { toneClass } from '../lib/tones.js';

const percent = (share) => `${Math.round(share * 100)}%`;

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// SVG has no gradient that follows a circle, so the arc is drawn in short steps
const STEPS = 32;

// One stretch of the ring, from and length as shares of the whole circle. A
// stretch of no length shows as a round end
function Arc({ from, length, blend }) {
  return (
    <circle
      className={length ? 'patterns-ring-arc' : 'patterns-ring-end'}
      cx="50"
      cy="50"
      r={RADIUS}
      strokeDasharray={`${CIRCUMFERENCE * length || 0.01} ${CIRCUMFERENCE}`}
      strokeDashoffset={-CIRCUMFERENCE * from}
      style={{ '--ring-blend': `${blend * 100}%` }}
      transform="rotate(-90 50 50)"
    />
  );
}

function Ring({ share, tone }) {
  const step = share / STEPS;

  return (
    <span className={`patterns-ring ${toneClass(tone)}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="patterns-ring-track" cx="50" cy="50" r={RADIUS} />
        {share > 0 && (
          <>
            <Arc from={0} length={0} blend={0} />
            {Array.from({ length: STEPS }, (_, index) => (
              <Arc
                key={index}
                from={index * step}
                // A slight overlap hides the seams between steps
                length={index < STEPS - 1 ? step * 1.2 : step}
                blend={index / (STEPS - 1)}
              />
            ))}
            <Arc from={share} length={0} blend={1} />
          </>
        )}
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
                ? toneClass(tone)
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

const BAR_NAMES = Object.freeze(['Before', 'After']);

// Before and after with their values, the taller of the two at full height
function Bars({ shares, tone }) {
  const top = Math.max(...shares) || 1;
  return (
    <span className="patterns-bars">
      {shares.map((share, index) => (
        <span
          className={`patterns-bar${index ? ` ${toneClass(tone)}` : ''}`}
          key={index}
          style={{ '--bar-share': share / top }}>
          <span className="visually-hidden">{BAR_NAMES[index]} </span>
          <span className="patterns-bar-value">{percent(share)}</span>
        </span>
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
          <strong className={toneClass(tone)}>{chart.value}</strong>{' '}
          {chart.unit}
          <span>{chart.caption}</span>
        </p>
      )}
      {chart?.type === 'hours' && <Hours chart={chart} tone={tone} />}
    </div>
  );
}
