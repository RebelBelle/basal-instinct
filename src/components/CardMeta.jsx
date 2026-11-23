import { formatAgeMinutes, formatTime } from '../lib/dateFormatters.js';
import Tooltip from './Tooltip.jsx';

const COPY = Object.freeze({
  updated: (age) => `Updated ${age}`,
  updatedNow: 'Updated just now',
});

// "Updated 5 min ago" at the bottom right of a card, with the exact time in a
// tooltip. `ageMinutes` is how long ago `updatedAt` was.
export default function CardMeta({ updatedAt, ageMinutes }) {
  return (
    <p className="card-meta">
      <Tooltip align="end" content={formatTime(updatedAt)}>
        {ageMinutes < 1
          ? COPY.updatedNow
          : COPY.updated(formatAgeMinutes(ageMinutes))}
      </Tooltip>
    </p>
  );
}
