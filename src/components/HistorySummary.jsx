import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { PATTERN_BOLUS_WINDOW_MINUTES } from '../config/patterns.js';
import Icon from './Icon.jsx';
import RangeSplit from './RangeSplit.jsx';

const COUNT_FORMATTER = new Intl.NumberFormat();

const COPY = Object.freeze({
  timeInRange: 'Time in Range',
  readings: (count, days) =>
    `Across ${COUNT_FORMATTER.format(count)} readings over ${days} ${days === 1 ? 'day' : 'days'}`,
  noReadings: 'No readings yet',
  average: 'Average',
  gmi: 'GMI',
  gmiDetail: 'Estimated A1C',
  sensorWear: 'Sensor Wear',
  sensorWearDetail: (minimum) => `${minimum} or more is reliable`,
  lowWear: (minimum) =>
    `Sensor wear is under ${minimum}, so treat these as rough numbers`,
  steady: 'Steady all day',
  dayPartPlural: Object.freeze({
    overnight: 'Nights',
    morning: 'Mornings',
    afternoon: 'Afternoons',
    evening: 'Evenings',
  }),
  timeOfDay: (part, direction, share, limit, goal) =>
    `${part} spend ${share} ${direction === 'low' ? 'below' : 'above'} ${limit} (goal: under ${goal})`,
  bolusResponse: (stillHigh, total, withCarbs, high) =>
    `${stillHigh} of ${total} ${withCarbs ? 'meals' : 'boluses'} were still above ${high} ${PATTERN_BOLUS_WINDOW_MINUTES / 60} hours later`,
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

// The top time-of-day flag and the bolus flag, or a steady line when neither
// flags.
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
  return lines.length ? lines : [COPY.steady];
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
          {history ? percent(history.inRange) : GLUCOSE_NULL_PLACEHOLDER}
        </p>
        <small className="today-detail">
          {history
            ? COPY.readings(history.readingCount, history.daysCovered)
            : COPY.noReadings}
        </small>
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
