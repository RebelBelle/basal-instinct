import {
  GLUCOSE_HISTORY,
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import Icon from './Icon.jsx';

const COUNT_FORMATTER = new Intl.NumberFormat();

const COPY = Object.freeze({
  timeInRange: 'Time in Range',
  readings: (count, days) =>
    `Across ${COUNT_FORMATTER.format(count)} readings over ${days} ${days === 1 ? 'day' : 'days'}`,
  noReadings: 'No readings yet',
  rangeSplit: 'Share of Readings by Range',
  below: (low) => `Below ${low}`,
  inRange: 'In Range',
  above: (high) => `Above ${high}`,
  average: 'Average',
  gmi: 'GMI',
  gmiDetail: 'Estimated A1C',
  sensorWear: 'Sensor Wear',
  sensorWearDetail: (minimum) => `${minimum} or more is reliable`,
  fewDays: (covered, days) =>
    `${covered} of ${days} days so far, so treat these as early numbers`,
  lowWear: (minimum) =>
    `Sensor wear is under ${minimum}, so treat these as rough numbers`,
  error: 'Glucose history is unavailable right now',
});

function percent(share) {
  if (share > 0 && share < 0.005) return '<1%';
  return `${Math.round(share * 100)}%`;
}

function caveat(history) {
  if (history.enoughData) return '';
  const minimum = percent(GLUCOSE_HISTORY.minSensorWear);
  return history.daysCovered < history.days
    ? COPY.fewDays(history.daysCovered, history.days)
    : COPY.lowWear(minimum);
}

// The Last 14 Days period of the summary card, from Nightscout history. It
// fills the same two columns as Today and says plainly when there is too
// little data to lean on.
export default function HistorySummary({ history, error = false }) {
  const note = error ? COPY.error : history ? caveat(history) : '';
  const split = history
    ? [
        {
          id: 'below',
          label: COPY.below(GLUCOSE_TARGET.low.toFixed(1)),
          share: history.below,
        },
        { id: 'in-range', label: COPY.inRange, share: history.inRange },
        {
          id: 'above',
          label: COPY.above(GLUCOSE_TARGET.high.toFixed(1)),
          share: history.above,
        },
      ]
    : [];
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
        {(split.length > 0 || note) && (
          <div className="range-split">
            {split.length > 0 && (
              <>
                <span className="range-split-bar" aria-hidden="true">
                  {split
                    .filter((part) => part.share > 0)
                    .map((part) => (
                      <span
                        className="range-split-segment"
                        data-range={part.id}
                        key={part.id}
                        style={{ '--range-share': part.share }}
                      />
                    ))}
                </span>
                <ul className="range-split-parts" aria-label={COPY.rangeSplit}>
                  {split.map((part) => (
                    <li className="range-split-part" key={part.id}>
                      <i
                        className={`icon-legend ${part.id === 'below' ? 'danger' : part.id === 'above' ? 'warning' : 'success'}`}
                        aria-hidden="true"
                      />
                      <span className="day-strip-label">{part.label}</span>
                      <strong className="day-strip-value">
                        {percent(part.share)}
                      </strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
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
