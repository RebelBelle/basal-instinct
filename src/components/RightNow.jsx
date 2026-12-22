import {
  GLUCOSE_NULL_PLACEHOLDER,
  GLUCOSE_RIGHT_NOW,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import { INSULIN_ON_BOARD, INSULIN_UNIT } from '../config/insulin.js';
import { formatClockTime, formatSpanMinutes } from '../lib/dateFormatters.js';
import { formatInsulinOnBoard } from '../lib/insulinFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import CardMeta from './CardMeta.jsx';
import Icon from './Icon.jsx';

const COPY = Object.freeze({
  heading: 'Right Now',
  stale: 'No New Readings',
  none: 'No recent readings',
  change: (value, duration) => `${value} in ${duration}`,
  inRange: 'In range',
  stretch: (label, duration) => `${label} for ${duration}`,
  trend: (label, change) => (change ? `${label} · ${change}` : label),
  // One message for every Dexcom failure; the last good reading stays on
  // screen.
  notice: 'Lost connection to Dexcom, showing your last reading',
  reconnect: 'Reconnect',
  insulinAsOf: (time) => `As of ${time}`,
  insulinStale: (time) => `No pump data since ${time}`,
  insulinNone: 'No recent pump data',
  insulinLoading: 'Loading insulin on board',
});

// Signed, so a change reads as a direction: "+0.8", "-1.2", "0.0".
const CHANGE_FORMATTER = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

// `units` is null once the pump data is too old to trust.
function InsulinOnBoard({ loading = false, units, asOf }) {
  const time = asOf && formatClockTime(asOf);
  const detail = !time
    ? COPY.insulinNone
    : units === null
      ? COPY.insulinStale(time)
      : COPY.insulinAsOf(time);
  return (
    <dl className="card-now-insulin" aria-busy={loading || undefined}>
      <dt className="today-label">
        <Icon
          aria-hidden="true"
          className="icon-metric"
          name="Syringe"
          size={18}
        />
        {INSULIN_ON_BOARD.label}
      </dt>
      {loading ? (
        <dd>
          <span className="visually-hidden">{COPY.insulinLoading}</span>
          <span className="skeleton skeleton-label" aria-hidden="true" />
        </dd>
      ) : (
        <dd>
          <span className="today-stat-value">
            {units === null
              ? GLUCOSE_NULL_PLACEHOLDER
              : formatInsulinOnBoard(units)}
            {units !== null && (
              <small className="metric-unit">{INSULIN_UNIT}</small>
            )}
          </span>
          <small className="card-now-insulin-detail">{detail}</small>
        </dd>
      )}
    </dl>
  );
}

// The current reading, then where it is (its state and how long it has held
// it) before where it is going (trend and recent change). The update age
// closes the card, with the clock time in a tooltip. Once stale, duration,
// trend and change hide because they describe a moment that has passed; the
// state stays in words so it never rests on color alone. `onReconnect` shows
// the connection notice. `insulinOnBoard` is null without a pump.
export default function RightNow({
  value,
  state,
  trend,
  updatedAt,
  ageMinutes,
  isStale,
  details,
  insulinOnBoard,
  onReconnect,
}) {
  const stateClass = state ? ` reading-block-${state.id}` : '';
  const staleClass = isStale ? ' reading-block-stale' : '';
  const live = details && !isStale;
  const change =
    live && details.change !== null
      ? COPY.change(
          CHANGE_FORMATTER.format(details.change),
          formatSpanMinutes(GLUCOSE_RIGHT_NOW.changeWindowMinutes),
        )
      : null;
  const stateLabel = state ? state.label || COPY.inRange : null;
  const stretch =
    live && details.stretchMinutes
      ? COPY.stretch(stateLabel, formatSpanMinutes(details.stretchMinutes))
      : stateLabel;
  const lead = !updatedAt ? COPY.none : isStale ? COPY.stale : stretch;
  const detail = !updatedAt
    ? null
    : isStale
      ? stateLabel
      : COPY.trend(trend.label, change);

  return (
    <Card
      as="section"
      className={`card-now reading-block${stateClass}${staleClass}`}
      aria-labelledby="now-heading">
      <CardHeader
        id="now-heading"
        level="h3"
        icon="Clock"
        title={COPY.heading}
      />

      <p className="reading-value" id="glucose-heading">
        {value?.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER}
        {value !== null && (
          <span className="arrow-trend">
            <Icon
              aria-hidden="true"
              name={trend.icon}
              size={24}
              strokeWidth={3}
            />
          </span>
        )}
        <small className="metric-unit">{GLUCOSE_TARGET.unit}</small>
      </p>

      <p className="updated">
        {isStale && <Icon aria-hidden="true" name="Clock" size={14} />}
        <span className="updated-lead">{lead}</span>
      </p>
      {(detail || updatedAt) && (
        <div className="card-now-footer">
          {detail && <p className="card-now-stretch">{detail}</p>}
          {updatedAt && (
            <CardMeta updatedAt={updatedAt} ageMinutes={ageMinutes} />
          )}
        </div>
      )}

      {insulinOnBoard && <InsulinOnBoard {...insulinOnBoard} />}

      {onReconnect && (
        <div className="connection-notice card-empty-state" role="status">
          <p>{COPY.notice}</p>
          <Button variant="secondary" onClick={onReconnect}>
            {COPY.reconnect}
          </Button>
        </div>
      )}
    </Card>
  );
}
