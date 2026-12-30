const percent = (share) => `${Math.round(share * 100)}%`;

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// The curve's drawing space, stretched to the card's width
const WIDTH = 100;
const HEIGHT = 40;

function Ring({ share, tone }) {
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
            key={hour}
            style={{ '--hour-share': share ?? 0 }}
          />
        ))}
      </div>
      <Axis ends={ends} />
    </>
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
  const { series, ends } = chart;
  const all = series
    .flatMap(({ values }) => values)
    .filter((value) => value !== null);
  const low = Math.min(...all);
  const high = Math.max(...all);
  return (
    <div className="patterns-curve-chart">
      <svg
        className={`patterns-curve patterns-tone-${tone}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}>
        {series.map((line, index) => (
          <path
            className={line.tone && `patterns-tone-${line.tone}`}
            d={curvePath(line.values, low, high)}
            key={index}
          />
        ))}
      </svg>
      <Axis ends={ends} />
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
    </div>
  );
}

// The daily line behind, with each period's average drawn across its days
function Periods({ chart, tone, label }) {
  const { periods, caption } = chart;
  const daily = periods.flatMap((period) => period.daily);
  const all = [
    ...daily.filter((share) => share !== null),
    ...periods.map(({ share }) => share),
  ];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const level = (share) => (share - low) / (high - low || 1);
  return (
    <>
      <span className="patterns-axis">{caption}</span>
      <div className="patterns-periods" role="img" aria-label={label}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true">
          <path d={curvePath(daily, low, high)} />
        </svg>
        {periods.map((period, index) => {
          const before = periods
            .slice(0, index)
            .reduce((sum, item) => sum + item.daily.length, 0);
          return (
            <span
              className={`patterns-period patterns-tone-${period.tone ?? tone}`}
              key={index}
              style={{
                '--period-start': before / daily.length,
                '--period-span': period.daily.length / daily.length,
                '--period-level': level(period.share),
              }}>
              <strong>{percent(period.share)}</strong>
              <small>{period.label}</small>
            </span>
          );
        })}
      </div>
    </>
  );
}

// A pattern's sentence with its chart: a ring for how often, period averages
// for before and after,
// hourly bars for when, a big number for a rise, curves to compare bolus splits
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
      {chart?.type === 'number' && (
        <p className="patterns-number-figure">
          <strong>{chart.value}</strong> {chart.unit}
          <span>{chart.caption}</span>
        </p>
      )}
      {chart?.type === 'periods' && (
        <Periods
          chart={chart}
          tone={tone}
          label={`${chart.caption}: ${chart.periods
            .map((period) => `${percent(period.share)} over ${period.label}`)
            .join(', then ')}`}
        />
      )}
      {chart?.type === 'curve' && (
        <Curve chart={chart} tone={tone} label={title} />
      )}
      {chart?.type === 'hours' && <Hours chart={chart} tone={tone} />}
    </div>
  );
}
