import { GLUCOSE_NULL_PLACEHOLDER, GLUCOSE_TARGET } from '../config/glucose.js';
import { formatTime } from '../lib/dateFormatters.js';
import Card from './Card.jsx';
import DayStrip from './DayStrip.jsx';
import Icon from './Icon.jsx';

const COPY = Object.freeze({
  heading: 'Today',
  timeInRange: 'Time in Range',
  readings: (count) => `Across ${count} readings`,
  noReadings: 'No readings yet',
  average: 'Average',
  highest: 'Highest',
  lowest: 'Lowest',
  at: (time) => `At ${time}`,
});

function value(number) {
  return number?.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER;
}

// One card for the whole day, so every number in it shares the same window:
// Time in Range leads, and the day's average and extremes sit beside it.
export default function MetricSummary({ summary, dayParts }) {
  const showBreakdown = Boolean(summary && dayParts?.length);
  const stats = [
    {
      label: COPY.average,
      icon: 'Droplets',
      value: value(summary?.average),
    },
    {
      label: COPY.highest,
      icon: 'ArrowUpToLine',
      value: value(summary?.highest.value),
      detail: summary && COPY.at(formatTime(summary.highest.timestamp)),
    },
    {
      label: COPY.lowest,
      icon: 'ArrowDownToLine',
      value: value(summary?.lowest.value),
      detail: summary && COPY.at(formatTime(summary.lowest.timestamp)),
    },
  ];

  return (
    <Card as="section" className="card-today" aria-labelledby="today-heading">
      <div className="card-today-body">
        <h2 className="card-today-heading" id="today-heading">
          {COPY.heading}
        </h2>
        <div className="today-range">
          <h3 className="today-label">
            <Icon
              aria-hidden="true"
              className="icon-metric"
              name="Target"
              size={18}
            />
            {COPY.timeInRange}
          </h3>
          <p className="today-range-value">
            {summary
              ? `${Math.round(summary.inRange * 100)}%`
              : GLUCOSE_NULL_PLACEHOLDER}
          </p>
          <small className="today-detail">
            {summary ? COPY.readings(summary.readings.length) : COPY.noReadings}
          </small>
          {showBreakdown && <DayStrip dayParts={dayParts} />}
        </div>
        <dl className="today-stats">
          {stats.map((stat) => (
            <div className="today-stat" key={stat.label}>
              <dt className="today-label">
                <Icon
                  aria-hidden="true"
                  className="icon-metric"
                  name={stat.icon}
                  size={18}
                />
                {stat.label}
              </dt>
              <dd>
                <span className="today-stat-value">
                  {stat.value}
                  <small className="metric-unit">{GLUCOSE_TARGET.unit}</small>
                </span>
                {stat.detail && (
                  <small className="today-detail">{stat.detail}</small>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
