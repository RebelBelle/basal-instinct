import { formatHour } from '../lib/dateFormatters.js';
import { RangeSplitBar } from './RangeSplit.jsx';

const COPY = Object.freeze({
  label: 'Time in Range by Part of Day',
  upcoming: 'Later',
  started: 'Now',
  empty: 'No Readings',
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

export default function DayStrip({ dayParts }) {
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
    </div>
  );
}
