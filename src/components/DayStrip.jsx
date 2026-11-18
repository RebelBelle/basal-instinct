import { GLUCOSE_TIME_IN_RANGE_GOAL } from '../config/glucose.js';
import { formatHour } from '../lib/dateFormatters.js';
import Icon from './Icon.jsx';
import { RangeSplitBar } from './RangeSplit.jsx';

const COPY = Object.freeze({
  label: 'Time in Range by Part of Day',
  upcoming: 'Later',
  started: 'Now',
  empty: 'No Readings',
  steady: 'Steady all day',
  steadySoFar: 'Steady all day so far',
  toughest: (label) => `${label} was your toughest stretch`,
  toughestSoFar: (label) => `${label} has been your toughest stretch so far`,
  toughSoFar: (label) => `${label} has been a tough stretch so far`,
});

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

function partValue(part) {
  if (part.status === 'upcoming') return COPY.upcoming;
  if (part.status === 'started') return COPY.started;
  if (part.inRange === null) return COPY.empty;
  return percent(part.inRange);
}

function describeDayParts(dayParts) {
  const available = dayParts.filter((part) => part.status === 'available');
  if (!available.length) return '';

  const toughest = available.reduce((lowest, part) =>
    part.inRange < lowest.inRange ? part : lowest,
  );
  const hasUpcoming = dayParts.some(
    (part) => part.status === 'upcoming' || part.inProgress,
  );

  if (toughest.inRange >= GLUCOSE_TIME_IN_RANGE_GOAL)
    return hasUpcoming ? COPY.steadySoFar : COPY.steady;
  if (available.length === 1) return COPY.toughSoFar(toughest.label);
  return hasUpcoming
    ? COPY.toughestSoFar(toughest.label)
    : COPY.toughest(toughest.label);
}

export default function DayStrip({ dayParts }) {
  const insight = describeDayParts(dayParts);

  return (
    <div className="day-strip">
      <ul className="day-strip-parts" aria-label={COPY.label}>
        {dayParts.map((part) => (
          <li
            className="day-strip-part"
            data-status={part.status}
            key={part.id}>
            {part.status === 'available' ? (
              <RangeSplitBar shares={part} />
            ) : (
              <span className="day-strip-track" aria-hidden="true" />
            )}
            <span className="day-strip-name">
              <span className="day-strip-label">{part.label}</span>
              <span className="day-strip-hours">
                {formatHour(part.startHour)}
              </span>
            </span>
            <strong className="day-strip-value">{partValue(part)}</strong>
          </li>
        ))}
      </ul>
      {insight && (
        <p className="day-strip-insight">
          <Icon
            aria-hidden="true"
            className="icon-insight"
            name="Lightbulb"
            size={14}
          />
          {insight}
        </p>
      )}
    </div>
  );
}
