import { GLUCOSE_NULL_PLACEHOLDER, GLUCOSE_TARGET } from '../config/glucose.js';
import { formatTime } from '../lib/dateFormatters.js';
import Card from './Card.jsx';
import DayStrip from './DayStrip.jsx';
import Icon from './Icon.jsx';

export function Metric({ metric, children }) {
  return (
    <Card className={`metric-item metric-${metric.tone}`}>
      <div className="metric-heading">
        <span className="metric-label">{metric.label}</span>
        <Icon
          aria-hidden="true"
          className="icon-metric"
          name={metric.icon}
          size={24}
        />
      </div>
      <h3>
        {metric.value}
        {metric.unit && <small className="metric-unit">{metric.unit}</small>}
      </h3>
      <small>{metric.detail}</small>
      {children}
    </Card>
  );
}

export default function MetricSummary({ summary, dayParts }) {
  const showBreakdown = Boolean(summary && dayParts?.length);
  const readingCount = summary?.readings.length;
  const metrics = [
    {
      label: 'Time in Range',
      value: summary
        ? `${Math.round(summary.inRange * 100)}%`
        : GLUCOSE_NULL_PLACEHOLDER,
      detail: summary
        ? `Across ${readingCount} readings today`
        : 'No readings today',
      icon: 'Star',
      tone: 'range',
    },
    {
      label: 'Average',
      value: summary ? summary.average.toFixed(1) : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: 'The day in one number',
      icon: 'Droplets',
      tone: 'average',
    },
    {
      label: 'Highest',
      value: summary
        ? summary.highest.value.toFixed(1)
        : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: summary
        ? `At ${formatTime(summary.highest.timestamp)}`
        : 'No readings today',
      icon: 'ArrowUp',
      tone: 'highest',
    },
    {
      label: 'Lowest',
      value: summary
        ? summary.lowest.value.toFixed(1)
        : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: summary
        ? `At ${formatTime(summary.lowest.timestamp)}`
        : 'No readings today',
      icon: 'ArrowDown',
      tone: 'lowest',
    },
  ];

  return (
    <div
      className={`metrics-side${showBreakdown ? ' metrics-side-breakdown' : ''}`}
      aria-label="Glucose Summary Metrics">
      {metrics.map((metric) => (
        <Metric key={metric.label} metric={metric}>
          {showBreakdown && metric.tone === 'range' && (
            <DayStrip dayParts={dayParts} />
          )}
        </Metric>
      ))}
    </div>
  );
}
