import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
  GLUCOSE_TIME_IN_RANGE_GOAL,
} from '../config/glucose.js';
import { PATTERN_BOLUS_WINDOW_MINUTES } from '../config/patterns.js';
import Icon from './Icon.jsx';
import RangeSplit from './RangeSplit.jsx';

const COUNT_FORMATTER = new Intl.NumberFormat();

const COPY = Object.freeze({
  inRange: (count) => `in range · ${COUNT_FORMATTER.format(count)} readings`,
  noReadings: 'No readings yet',
  average: 'Average',
  gmi: 'GMI',
  gmiDetail: 'Estimated A1C',
  sensorWear: 'Sensor Wear',
  sensorWearDetail: (minimum) => `${minimum} or more is reliable`,
  lowWear: (minimum) =>
    `With under ${minimum} sensor wear, these are estimates`,
  steady: (goal) => `Steady overall: you met the ${goal} in-range goal`,
  toughest: (part) => `Your ${part} were the toughest stretch`,
  dayPartPlural: Object.freeze({
    overnight: 'nights',
    morning: 'mornings',
    afternoon: 'afternoons',
    evening: 'evenings',
  }),
  timeOfDay: (part, direction, share, limit, goal) =>
    `You spent ${share} of your ${part} ${direction === 'low' ? 'below' : 'above'} ${limit} (goal: under ${goal})`,
  bolusResponse: (stillHigh, total, withCarbs, high) =>
    `${stillHigh} of your ${total} ${withCarbs ? 'meals' : 'boluses'} left you above ${high} after ${PATTERN_BOLUS_WINDOW_MINUTES / 60} hours`,
});

function percent(share) {
  if (share > 0 && share < 0.005) return '<1%';
  return `${Math.round(share * 100)}%`;
}

// Periods only show numbers once history covers them, so the remaining
// caveat is sensor wear.
function caveat(history) {
  return history.enoughData
    ? ''
    : COPY.lowWear(percent(GLUCOSE_HISTORY.minSensorWear));
}

// The top time-of-day flag and the bolus flag. Without either, a steady line
// when the period met the same goal as Steady Days, else its toughest part.
function insights(history) {
  const [timeOfDay] = history.timeOfDayPatterns;
  const bolus = history.bolusPattern;
  const lines = [
    timeOfDay &&
      COPY.timeOfDay(
        COPY.dayPartPlural[timeOfDay.partId],
        timeOfDay.direction,
        `${timeOfDay.percent}%`,
        GLUCOSE_TARGET[timeOfDay.direction].toFixed(1),
        `${timeOfDay.goalPercent}%`,
      ),
    bolus &&
      COPY.bolusResponse(
        bolus.stillHigh,
        bolus.sampleSize,
        bolus.withCarbs,
        GLUCOSE_TARGET.high.toFixed(1),
      ),
  ].filter(Boolean);
  if (lines.length) return lines;
  if (history.inRange >= GLUCOSE_TIME_IN_RANGE_GOAL)
    return [COPY.steady(percent(GLUCOSE_TIME_IN_RANGE_GOAL))];
  const toughest = COPY.dayPartPlural[history.toughestPartId];
  return toughest ? [COPY.toughest(toughest)] : [];
}

// The Last 14 Days period of the summary card, from Nightscout history. It
// fills the same two columns as Today and says plainly when there is too
// little data to lean on.
export default function HistorySummary({ history }) {
  const note = history ? caveat(history) : '';
  const patternLines = history ? insights(history) : [];
  const stats = [
    {
      label: COPY.average,
      icon: 'Droplets',
      value: history?.average.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
    },
    {
      label: COPY.gmi,
      icon: 'FlaskConical',
      value: history ? `${history.gmi.toFixed(1)}%` : GLUCOSE_NULL_PLACEHOLDER,
      detail: COPY.gmiDetail,
    },
    {
      label: COPY.sensorWear,
      icon: 'Radio',
      value: history ? percent(history.sensorWear) : GLUCOSE_NULL_PLACEHOLDER,
      detail: COPY.sensorWearDetail(percent(GLUCOSE_HISTORY.minSensorWear)),
    },
  ];

  return (
    <>
      <div className="today-range">
        <p className="today-range-value">
          {history ? percent(history.inRange) : GLUCOSE_NULL_PLACEHOLDER}{' '}
          <small className="today-detail">
            {history ? COPY.inRange(history.readingCount) : COPY.noReadings}
          </small>
        </p>
        {(history || note) && (
          <div className="range-split">
            {history && <RangeSplit shares={history} formatShare={percent} />}
            {patternLines.map((line) => (
              <p className="day-strip-insight" key={line}>
                <Icon
                  aria-hidden="true"
                  className="icon-insight"
                  name="Lightbulb"
                  size={14}
                />
                {line}
              </p>
            ))}
            {note && (
              <p className="day-strip-insight" role="status">
                <Icon
                  aria-hidden="true"
                  className="icon-insight"
                  name="Info"
                  size={14}
                />
                {note}
              </p>
            )}
          </div>
        )}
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
                {stat.unit && history && (
                  <small className="metric-unit">{stat.unit}</small>
                )}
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
