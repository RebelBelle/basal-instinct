import { useState } from 'react';
import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { formatDurationMinutes, formatTime } from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card from './Card.jsx';
import DayStrip from './DayStrip.jsx';
import EmptyStateIllustration from './EmptyStateIllustration.jsx';
import HistorySummary from './HistorySummary.jsx';
import Icon from './Icon.jsx';
import RangeSplit from './RangeSplit.jsx';
import SummarySkeleton from './SummarySkeleton.jsx';

const COPY = Object.freeze({
  today: 'Today',
  historyHeading: (days) => `Last ${days} Days`,
  // Matches the chart's hour switch (1h, 3h); the heading spells it out.
  historyOption: (days) => `${days}d`,
  periodSwitch: 'Summary Period',
  loading: 'Loading glucose history',
  connectTitle: 'Your history lives in Nightscout',
  connectBody: (days) =>
    `Connect your Nightscout site to see your last ${days} days`,
  connectAction: 'Add Pump',
  unavailableTitle: 'History is unavailable right now',
  unavailableBody: "Nightscout can't be reached, but Today stays live",
  emptyTitle: (days) => `No readings in the last ${days} days`,
  emptyBody: 'They will appear here as your sensor sends them',
  growingTitle: (days) => `Your ${days}-day view is on its way`,
  growingBody: (days, remaining) =>
    `It fills in after ${days} days of readings, ${remaining} ${remaining === 1 ? 'day' : 'days'} to go`,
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
  // Today reads better as time spent than as a share, e.g. "1h 50m above".
  const timeFor = (share) =>
    formatDurationMinutes(
      Math.round(share * (summary?.readings.length ?? 0)) *
        GLUCOSE_HISTORY.readingIntervalMinutes,
    );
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
        {summary && (
          <div className="range-split">
            <RangeSplit shares={summary} formatShare={timeFor} />
          </div>
        )}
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

function HistoryEmptyState({ name, title, body, action }) {
  return (
    <div className="summary-empty" role="status">
      <EmptyStateIllustration name={name} />
      <h3 className="summary-empty-title">{title}</h3>
      <p className="summary-empty-body">{body}</p>
      {action && (
        <Button variant="secondary" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

// The body for one history period: a skeleton while loading, a friendly
// empty state when there is nothing honest to show yet, otherwise the numbers.
function HistoryPeriod({ history, days, onConnectHistory }) {
  if (history.state === 'loading')
    return (
      <>
        <span className="visually-hidden" role="status">
          {COPY.loading}
        </span>
        <SummarySkeleton />
      </>
    );
  if (history.state === 'not-connected')
    return (
      <HistoryEmptyState
        name="history-connect"
        title={COPY.connectTitle}
        body={COPY.connectBody(days)}
        action={
          onConnectHistory && {
            label: COPY.connectAction,
            onClick: onConnectHistory,
          }
        }
      />
    );
  if (history.state === 'error')
    return (
      <HistoryEmptyState
        name="history-unavailable"
        title={COPY.unavailableTitle}
        body={COPY.unavailableBody}
      />
    );

  const period = history.periods.find((item) => item.days === days);
  if (!period || period.status === 'empty')
    return (
      <HistoryEmptyState
        name="history-growing"
        title={COPY.emptyTitle(days)}
        body={COPY.emptyBody}
      />
    );
  if (period.status === 'too-short')
    return (
      <HistoryEmptyState
        name="history-growing"
        title={COPY.growingTitle(days)}
        body={COPY.growingBody(days, days - period.summary.daysCovered)}
      />
    );
  return <HistorySummary history={period.summary} />;
}

// One summary card with one window at a time: Today by default, plus every
// rolling period in GLUCOSE_HISTORY when `history` is given. Every period is
// always offered, so the card shows what it can do; a period without enough
// history explains when it will fill in instead of showing thin numbers.
// `history.state` is 'loading', 'not-connected', 'error' or 'ready'.
export default function MetricSummary({
  summary,
  dayParts,
  history = null,
  onConnectHistory,
  defaultPeriod = 'today',
}) {
  const [selected, setSelected] = useState(defaultPeriod);
  const options = [
    { id: 'today', heading: COPY.today, option: COPY.today },
    ...(history
      ? GLUCOSE_HISTORY.periods.map((days) => ({
          id: days,
          heading: COPY.historyHeading(days),
          option: COPY.historyOption(days),
        }))
      : []),
  ];
  const current = options.find((item) => item.id === selected) ?? options[0];

  return (
    <Card as="section" className="card-today" aria-labelledby="today-heading">
      <div className="card-today-body">
        <div className="card-today-header">
          <h2 className="card-today-heading" id="today-heading">
            {current.heading}
          </h2>
          {history && (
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
        {current.id === 'today' ? (
          <TodaySummary summary={summary} dayParts={dayParts} />
        ) : (
          <HistoryPeriod
            history={history}
            days={current.id}
            onConnectHistory={onConnectHistory}
          />
        )}
      </div>
    </Card>
  );
}
