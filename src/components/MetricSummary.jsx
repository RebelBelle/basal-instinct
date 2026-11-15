import { useState } from 'react';
import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { formatTime } from '../lib/dateFormatters.js';
import Card from './Card.jsx';
import DayStrip from './DayStrip.jsx';
import HistorySummary from './HistorySummary.jsx';
import Icon from './Icon.jsx';

const COPY = Object.freeze({
  today: 'Today',
  historyHeading: (days) => `Last ${days} Days`,
  historyOption: (days) => `${days} Days`,
  periodSwitch: 'Summary Period',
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

function TodaySummary({ summary, dayParts }) {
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
    <>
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
    </>
  );
}

// One summary card with one window at a time: Today by default, and each
// rolling period (Last 14 Days, Last 30 Days) from Nightscout history when it
// is available. Every number in the card shares the selected window.
// `historyPeriods` holds only the periods with enough history to differ from
// a shorter one; without any, the first period still appears so a loading
// gap or error can be explained.
export default function MetricSummary({
  summary,
  dayParts,
  showHistory = false,
  historyPeriods = [],
  historyError = false,
  defaultPeriod = 'today',
}) {
  const [selected, setSelected] = useState(defaultPeriod);
  const periods = showHistory
    ? historyPeriods.length
      ? historyPeriods
      : [{ days: GLUCOSE_HISTORY.periods[0] }]
    : [];
  const options = [
    { id: 'today', heading: COPY.today, option: COPY.today },
    ...periods.map((history) => ({
      id: history.days,
      heading: COPY.historyHeading(history.days),
      option: COPY.historyOption(history.days),
      history: history.readingCount ? history : null,
    })),
  ];
  // Fall back to Today if the selected period is no longer offered.
  const current = options.find((item) => item.id === selected) ?? options[0];

  return (
    <Card as="section" className="card-today" aria-labelledby="today-heading">
      <div className="card-today-body">
        <div className="card-today-header">
          <h2 className="card-today-heading" id="today-heading">
            {current.heading}
          </h2>
          {showHistory && (
            <div
              className="range-switch"
              role="group"
              aria-label={COPY.periodSwitch}>
              {options.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={current.id === item.id ? 'active' : ''}
                  onClick={() => setSelected(item.id)}
                  aria-pressed={current.id === item.id}>
                  {item.option}
                </button>
              ))}
            </div>
          )}
        </div>
        {current.id !== 'today' ? (
          <HistorySummary history={current.history} error={historyError} />
        ) : (
          <TodaySummary summary={summary} dayParts={dayParts} />
        )}
      </div>
    </Card>
  );
}
