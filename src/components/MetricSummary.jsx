import { useState } from 'react';
import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { MEAL_CARB_UNIT } from '../config/meals.js';
import { formatSpanMinutes, formatTime } from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import DayStrip from './DayStrip.jsx';
import EmptyStateIllustration from './EmptyStateIllustration.jsx';
import HistorySummary from './HistorySummary.jsx';
import Icon from './Icon.jsx';
import { insulinStat } from './insulinStat.js';
import RangeSplit from './RangeSplit.jsx';
import SummarySkeleton from './SummarySkeleton.jsx';

const COPY = Object.freeze({
  today: 'Today',
  historyHeading: (days) => `Last ${days} Days`,
  // Matches the chart's hour switch (1h, 3h); the heading spells it out.
  historyOption: (days) => `${days}d`,
  periodSwitch: 'Summary Period',
  loading: 'Loading glucose history',
  connectTitle: 'See the full picture',
  connectBody: 'Sync to Nightscout to view your history',
  connectAction: 'Add Pump',
  unavailableTitle: 'History is unavailable right now',
  unavailableBody: "Nightscout can't be reached, but Today stays live",
  emptyTitle: (days) => `No readings in the last ${days} days`,
  emptyBody: 'They will appear here as your sensor sends them',
  growingTitle: (days) => `Your ${days}-day view is on its way`,
  growingBody: (days, remaining) =>
    `It fills in after ${days} days of readings, ${remaining} ${remaining === 1 ? 'day' : 'days'} to go`,
  inRange: (count) => `in range · ${count} readings`,
  noReadings: 'No readings yet',
  average: 'Average',
  highest: 'Highest',
  lowest: 'Lowest',
  carbs: 'Bolus Carbs',
  carbsDetail: 'Total so far',
  insulinDetail: 'Total so far',
  at: (time) => `At ${time}`,
});

const CARBS_FORMATTER = new Intl.NumberFormat();

function value(number) {
  return number?.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER;
}

// `carbs` and `insulin` are today's totals, or null until pump records load.
function TodaySummary({ summary, dayParts, carbs, insulin }) {
  // Today reads better as time spent than as a share, e.g. "1 hr 50 min".
  const timeFor = (share) =>
    formatSpanMinutes(
      Math.round(share * (summary?.readings.length ?? 0)) *
        GLUCOSE_HISTORY.readingIntervalMinutes,
      { withMinutes: true },
    );
  const showBreakdown = Boolean(summary && dayParts?.length);
  const stats = [
    {
      label: COPY.average,
      icon: 'Droplets',
      value: value(summary?.average),
      unit: GLUCOSE_TARGET.unit,
    },
    {
      label: COPY.highest,
      icon: 'ArrowUpToLine',
      value: value(summary?.highest.value),
      unit: GLUCOSE_TARGET.unit,
      detail: summary && COPY.at(formatTime(summary.highest.timestamp)),
    },
    {
      label: COPY.lowest,
      icon: 'ArrowDownToLine',
      value: value(summary?.lowest.value),
      unit: GLUCOSE_TARGET.unit,
      detail: summary && COPY.at(formatTime(summary.lowest.timestamp)),
    },
    ...(carbs != null
      ? [
          {
            label: COPY.carbs,
            icon: 'Utensils',
            value: CARBS_FORMATTER.format(Math.round(carbs)),
            unit: MEAL_CARB_UNIT,
            detail: COPY.carbsDetail,
          },
        ]
      : []),
    ...(insulin != null ? [insulinStat(insulin, COPY.insulinDetail)] : []),
  ];

  return (
    <>
      <div className="today-range">
        <p className="today-range-value">
          {summary
            ? `${Math.round(summary.inRange * 100)}%`
            : GLUCOSE_NULL_PLACEHOLDER}{' '}
          <small className="today-detail">
            {summary ? COPY.inRange(summary.readings.length) : COPY.noReadings}
          </small>
        </p>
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
                <small className="metric-unit">{stat.unit}</small>
              </span>
              {stat.detail && (
                <small className="today-detail">{stat.detail}</small>
              )}
              {stat.parts?.map((part) => (
                <small className="today-detail" key={part}>
                  {part}
                </small>
              ))}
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
        body={COPY.connectBody}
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
  carbs = null,
  insulin = null,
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
      <CardHeader id="today-heading" icon="ChartColumn" title={current.heading}>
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
      </CardHeader>
      <div className="card-today-body">
        {current.id === 'today' ? (
          <TodaySummary
            summary={summary}
            dayParts={dayParts}
            carbs={carbs}
            insulin={insulin}
          />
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
