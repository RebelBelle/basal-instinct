import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { MEAL_CARB_UNIT } from '../config/meals.js';
import Icon from './Icon.jsx';
import { insulinStat } from './insulinStat.js';
import RangeSplit from './RangeSplit.jsx';

const COUNT_FORMATTER = new Intl.NumberFormat();

const COPY = Object.freeze({
  inRange: (count) => `in range · ${COUNT_FORMATTER.format(count)} readings`,
  noReadings: 'No readings yet',
  average: 'Average',
  gmi: 'GMI',
  gmiDetail: 'Estimated A1C',
  sensorWear: 'Sensor Wear',
  carbs: 'Bolus Carbs',
  carbsDetail: 'Average per day',
  insulinDetail: 'Average per day',
  sensorWearDetail: (minimum) => `${minimum} or more is reliable`,
  lowWear: (minimum) =>
    `With under ${minimum} sensor wear, these are estimates`,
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

// The Last 14 Days period of the summary card, from Nightscout history. It
// fills the same two columns as Today and says plainly when there is too
// little data to lean on.
export default function HistorySummary({ history }) {
  const note = history ? caveat(history) : '';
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
    {
      label: COPY.carbs,
      icon: 'Utensils',
      value:
        history?.averageCarbs != null
          ? COUNT_FORMATTER.format(Math.round(history.averageCarbs))
          : GLUCOSE_NULL_PLACEHOLDER,
      unit: MEAL_CARB_UNIT,
      detail: COPY.carbsDetail,
    },
    ...(history?.averageInsulin
      ? [insulinStat(history.averageInsulin, COPY.insulinDetail)]
      : []),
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
