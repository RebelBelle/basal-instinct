const percent = (share) => `${Math.round(share * 100)}%`;

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// The curve's drawing space, stretched to the card's width
const WIDTH = 100;
const HEIGHT = 40;

function Ring({ share, tone, label }) {
  return (
    <span className={`patterns-ring patterns-tone-${tone}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span>{percent(share)}</span>
      {label && <small className="patterns-axis">{label}</small>}
    </span>
  );
}

// A smooth line through the values, broken where one is missing
function curvePath(values, low, high) {
  const x = (index) => (index / (values.length - 1)) * WIDTH;
  const y = (value) => HEIGHT - ((value - low) / (high - low || 1)) * HEIGHT;
  return values
    .map((value, index) => {
      if (value === null) return '';
      const previous = values[index - 1] ?? null;
      if (previous === null) return `M${x(index)} ${y(value)}`;
      const middle = (x(index - 1) + x(index)) / 2;
      return `C${middle} ${y(previous)} ${middle} ${y(value)} ${x(index)} ${y(value)}`;
    })
    .join('');
}

function Curve({ chart, tone, label }) {
  const { series, floor, goal, highlight = [], ends, caption } = chart;
  const all = series
    .flatMap(({ values }) => values)
    .filter((value) => value !== null);
  const low = floor ?? Math.min(...all);
  const high = Math.max(...all, goal ?? low);
  return (
    <>
      {caption && <span className="patterns-axis">{caption}</span>}
      <svg
        className={`patterns-curve patterns-tone-${tone}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}>
        {highlight.map(([from, to]) => (
          <rect
            key={from}
            x={from * WIDTH}
            width={(to - from) * WIDTH}
            height={HEIGHT}
          />
        ))}
        {goal !== undefined && (
          <line
            x1="0"
            x2={WIDTH}
            y1={HEIGHT - ((goal - low) / (high - low || 1)) * HEIGHT}
            y2={HEIGHT - ((goal - low) / (high - low || 1)) * HEIGHT}
          />
        )}
        {series.map((line, index) => (
          <path
            className={line.tone && `patterns-tone-${line.tone}`}
            d={curvePath(line.values, low, high)}
            key={index}
          />
        ))}
      </svg>
      <span className="patterns-axis">
        {ends.map((end, index) => (
          <span key={index}>{end}</span>
        ))}
      </span>
      {series.length > 1 && (
        <span className="patterns-legend">
          {series.map((line) => (
            <span
              className={`patterns-tone-${line.tone ?? tone}`}
              key={line.label}>
              ● {line.label}
            </span>
          ))}
        </span>
      )}
    </>
  );
}

// A pattern's sentence with its chart: a ring for how often, two rings for
// before and after, a curve for when or how glucose moves
export default function PatternFigure({ chart, tone, title, children }) {
  if (chart?.type === 'ring')
    return (
      <div className="patterns-figure patterns-figure-ring">
        <Ring share={chart.share} tone={tone} />
        {children}
      </div>
    );
  return (
    <div className="patterns-figure">
      {children}
      {chart?.type === 'rings' && (
        <>
          <div className="patterns-rings">
            {chart.rings.map((ring) => (
              <Ring {...ring} key={ring.label} tone={ring.tone ?? tone} />
            ))}
          </div>
          <span className="patterns-axis">{chart.caption}</span>
        </>
      )}
      {chart?.type === 'curve' && (
        <Curve chart={chart} tone={tone} label={chart.caption ?? title} />
      )}
    </div>
  );
}
