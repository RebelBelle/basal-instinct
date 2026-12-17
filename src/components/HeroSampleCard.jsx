import {
  GLUCOSE_CHART,
  GLUCOSE_TARGET,
  TREND_STYLES,
} from '../config/glucose.js';
import Icon from './Icon.jsx';

// Made-up readings for the homepage preview, not anyone's data.
const SAMPLE = Object.freeze({
  readings: [
    5.4, 5.2, 5.1, 5.3, 6.4, 8.2, 9.6, 8.4, 7.1, 6.5, 6.2, 7.6, 9.1, 8, 6.9,
    6.4, 7.5, 8.6, 7.7, 6.8, 6.5, 6.3,
  ],
  trend: TREND_STYLES.FLAT,
  // Chart scale in the glucose unit
  scale: { min: 2, max: 12 },
});

// Marks made-up previews, here and in How It Works
export const SAMPLE_BADGE = 'Sample Data';

const SAMPLE_COPY = Object.freeze({
  now: 'Now',
  badge: SAMPLE_BADGE,
});

const VIEW = Object.freeze({ width: 240, height: 64, pad: 6 });

function y(value) {
  const { min, max } = SAMPLE.scale;
  const usable = VIEW.height - VIEW.pad * 2;
  return VIEW.pad + usable * (1 - (value - min) / (max - min));
}

function x(index) {
  const usable = VIEW.width - VIEW.pad * 2;
  return VIEW.pad + (usable * index) / (SAMPLE.readings.length - 1);
}

export default function HeroSampleCard() {
  const points = SAMPLE.readings.map(
    (value, index) => `${x(index)},${y(value)}`,
  );
  const lastIndex = SAMPLE.readings.length - 1;
  const current = SAMPLE.readings[lastIndex];
  // Lines at the target range edges, styled like the dashboard chart's
  const rangeEdges = [y(GLUCOSE_TARGET.high), y(GLUCOSE_TARGET.low)];

  return (
    // Decorative, like the reading badges: the illustration overlaps it on
    // purpose, so screen readers skip it rather than announce a fake reading
    <figure
      className="hero-sample-card reading-block reading-block-in-range"
      aria-hidden="true">
      <div className="hero-sample-header">
        <span className="hero-sample-now">{SAMPLE_COPY.now}</span>
        <span className="sample-badge">{SAMPLE_COPY.badge}</span>
      </div>
      <p className="hero-sample-value">
        {current.toFixed(1)}
        <span className="arrow-trend">
          <Icon
            aria-hidden="true"
            name={SAMPLE.trend.icon}
            size={20}
            strokeWidth={3}
          />
        </span>
        <small className="metric-unit">{GLUCOSE_TARGET.unit}</small>
      </p>
      <p className="updated">
        <span className="updated-lead">{SAMPLE.trend.label}</span>
      </p>
      <svg
        className="hero-sample-chart"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        aria-hidden="true">
        {rangeEdges.map((edge) => (
          <line
            key={edge}
            className={GLUCOSE_CHART.ruleClass}
            x1={VIEW.pad}
            x2={VIEW.width - VIEW.pad}
            y1={edge}
            y2={edge}
          />
        ))}
        <polyline className="hero-sample-line" points={points.join(' ')} />
        <circle
          className="hero-sample-dot"
          cx={x(lastIndex)}
          cy={y(current)}
          r="4"
        />
      </svg>
    </figure>
  );
}
