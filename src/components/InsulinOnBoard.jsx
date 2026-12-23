import { INSULIN_ON_BOARD, INSULIN_UNIT } from '../config/insulin.js';
import { formatAgeMinutes, formatSpanMinutes } from '../lib/dateFormatters.js';
import { formatInsulinUnits } from '../lib/insulinFormatters.js';
import Icon from './Icon.jsx';

const COPY = Object.freeze({
  justNow: 'just now',
  stale: (duration) => `No pump data for ${duration}`,
  none: 'No recent pump data',
  loading: 'Loading insulin on board',
});

// The pump's newest value and its age, under the chart legend. `units` is null
// once the value is too old to trust, `ageMinutes` when there is none at all.
export default function InsulinOnBoard({ loading = false, units, ageMinutes }) {
  let value;
  if (loading)
    value = (
      <>
        <span className="visually-hidden">{COPY.loading}</span>
        <span className="skeleton skeleton-label" aria-hidden="true" />
      </>
    );
  else if (ageMinutes === null) value = <small>{COPY.none}</small>;
  else if (units === null)
    value = <small>{COPY.stale(formatSpanMinutes(ageMinutes))}</small>;
  else
    value = (
      <>
        <span className="today-stat-value">
          {formatInsulinUnits(units)}
          <small className="metric-unit">{INSULIN_UNIT}</small>
        </span>
        <small>
          {ageMinutes < 1 ? COPY.justNow : formatAgeMinutes(ageMinutes)}
        </small>
      </>
    );

  return (
    <dl className="card-chart-insulin" aria-busy={loading || undefined}>
      <dt className="today-label">
        <Icon
          aria-hidden="true"
          className="icon-metric"
          name="Syringe"
          size={18}
        />
        {INSULIN_ON_BOARD.label}
      </dt>
      <dd>{value}</dd>
    </dl>
  );
}
