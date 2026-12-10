import { GLUCOSE_NULL_PLACEHOLDER } from '../config/glucose.js';
import { INSULIN_BOLUS_LABEL, INSULIN_UNIT } from '../config/insulin.js';
import { MEAL_CARB_UNIT } from '../config/meals.js';
import Icon from './Icon.jsx';

const UNITS_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});
// Today's counts are whole; averages per day keep one decimal.
const COUNT_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

const COPY = Object.freeze({
  insulin: (perDay) => (perDay ? 'insulin per day' : 'insulin so far'),
  split: 'Basal and Bolus',
  basal: 'Basal',
  bolus: 'Bolus',
  share: (units, percent) =>
    `${UNITS_FORMATTER.format(units)} ${INSULIN_UNIT} · ${percent}%`,
  manualBoluses: INSULIN_BOLUS_LABEL.manual.other,
  automaticBoluses: INSULIN_BOLUS_LABEL.automatic.other,
  carbs: 'Bolus Carbs',
  detail: (perDay) => (perDay ? 'Average per day' : 'Total so far'),
});

// The summary card's Insulin & Carbs face. `insulin` and `carbs` are null
// until loaded or when basal data is too thin.
export default function PumpSummary({ insulin, carbs, perDay = false }) {
  // Bolus takes the rest, so the shares add up to 100%.
  const basalShare =
    insulin?.total > 0 ? Math.round((insulin.basal / insulin.total) * 100) : 0;
  const parts = insulin
    ? [
        {
          id: 'basal',
          label: COPY.basal,
          units: insulin.basal,
          share: basalShare,
        },
        {
          id: 'bolus',
          label: COPY.bolus,
          units: insulin.bolus,
          share: 100 - basalShare,
        },
      ]
    : [];
  const count = (value) =>
    insulin
      ? COUNT_FORMATTER.format(perDay ? value : Math.round(value))
      : GLUCOSE_NULL_PLACEHOLDER;
  const stats = [
    {
      label: COPY.manualBoluses,
      icon: 'Syringe',
      value: count(insulin?.manualBoluses),
    },
    {
      label: COPY.automaticBoluses,
      icon: 'Syringe',
      value: count(insulin?.automaticBoluses),
    },
    {
      label: COPY.carbs,
      icon: 'Utensils',
      value:
        carbs != null
          ? COUNT_FORMATTER.format(Math.round(carbs))
          : GLUCOSE_NULL_PLACEHOLDER,
      unit: carbs != null && MEAL_CARB_UNIT,
    },
  ];

  return (
    <>
      <div className="today-range">
        <p className="today-range-value">
          {insulin
            ? UNITS_FORMATTER.format(insulin.total)
            : GLUCOSE_NULL_PLACEHOLDER}
          {insulin && <small className="metric-unit">{INSULIN_UNIT}</small>}{' '}
          <small className="today-detail">{COPY.insulin(perDay)}</small>
        </p>
        {insulin && insulin.total > 0 && (
          <div className="range-split">
            <span className="range-split-bar" aria-hidden="true">
              {parts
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
            <ul
              className="range-split-parts range-split-parts-pair"
              aria-label={COPY.split}>
              {parts.map((part) => (
                <li className="range-split-part" key={part.id}>
                  <i className={`icon-legend ${part.id}`} aria-hidden="true" />
                  <span className="day-strip-label">{part.label}</span>
                  <strong className="day-strip-value">
                    {COPY.share(part.units, part.share)}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="today-stats">
        <p className="today-stats-heading">{COPY.detail(perDay)}</p>
        <dl className="today-stats-list">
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
                  {stat.unit && (
                    <small className="metric-unit">{stat.unit}</small>
                  )}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
