import { GLUCOSE_TIME_IN_RANGE_GOAL } from '../config/glucose.js';
import { formatWeekday } from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import Icon from './Icon.jsx';
import InfoTip from './InfoTip.jsx';

const COPY = Object.freeze({
  heading: 'Steady Days',
  about: 'About Steady Days',
  goal: (goal) => `Days with ${goal} or more in range`,
  count: (steady, days) => `${steady} of ${days} days`,
  week: 'Time in Range by Day',
  dayStatus: Object.freeze({
    steady: 'steady',
    missed: 'below goal',
    empty: 'not enough readings',
  }),
  dayLabel: (weekday, value, status) =>
    value
      ? `${weekday}, ${value} in range, ${status}`
      : `${weekday}, ${status}`,
  perfect: 'A perfect week, every day steady',
  notEnough: 'Not enough readings yet to judge these days',
  ghostHeading: 'Start a Streak',
  ghostBody:
    'Sync Nightscout and watch your daily data turn into a winning streak!',
  connectAction: 'Add Pump',
});

const percent = (share) => `${Math.round(share * 100)}%`;

// Only a perfect week or a week without readings gets a note; the markers
// already show everything else.
function insight({ days, steadyCount, judgedCount }) {
  if (steadyCount === days.length)
    return { icon: 'Trophy', text: COPY.perfect };
  if (!judgedCount) return { icon: 'Info', text: COPY.notEnough };
  return null;
}

// A see-through card that pitches streaks until Nightscout is connected,
// because without history the week can never fill in.
function SteadyDaysGhost({ onConnect }) {
  return (
    <Card
      as="section"
      className="card-steady card-ghost"
      aria-labelledby="steady-heading">
      <CardHeader
        id="steady-heading"
        level="h3"
        icon="Flame"
        title={COPY.ghostHeading}
      />
      <p className="today-detail">{COPY.ghostBody}</p>
      <Button variant="secondary" onClick={onConnect}>
        {COPY.connectAction}
      </Button>
    </Card>
  );
}

// Whole days at or above the time-in-range goal, as a row of day markers.
// `onConnect` swaps in the ghost card when Nightscout is missing.
export default function SteadyDays({ steadyDays, onConnect }) {
  if (onConnect) return <SteadyDaysGhost onConnect={onConnect} />;
  const { days, steadyCount, judgedCount } = steadyDays;
  const note = insight(steadyDays);

  return (
    <Card as="section" className="card-steady" aria-labelledby="steady-heading">
      <CardHeader
        id="steady-heading"
        level="h3"
        icon="Flame"
        title={
          <>
            {COPY.heading}
            <InfoTip id="steady-goal-tip" label={COPY.about}>
              {COPY.goal(percent(GLUCOSE_TIME_IN_RANGE_GOAL))}
            </InfoTip>
          </>
        }>
        {judgedCount > 0 && (
          <p className="steady-count">{COPY.count(steadyCount, days.length)}</p>
        )}
      </CardHeader>

      <ul className="steady-week" aria-label={COPY.week}>
        {days.map((day, index) => {
          const value = day.inRange === null ? '' : percent(day.inRange);
          return (
            <li
              className="steady-day"
              data-status={day.status}
              key={day.date.toDateString()}
              style={{ '--day-index': index }}
              aria-label={COPY.dayLabel(
                formatWeekday(day.date, { long: true }),
                value,
                COPY.dayStatus[day.status],
              )}>
              <span className="steady-marker" aria-hidden="true">
                {day.status === 'steady' && (
                  <Icon name="Check" size={14} strokeWidth={3} />
                )}
              </span>
              <span className="day-strip-label" aria-hidden="true">
                {formatWeekday(day.date)}
              </span>
            </li>
          );
        })}
      </ul>

      {note && (
        <p className="day-strip-insight">
          <Icon
            aria-hidden="true"
            className="icon-insight"
            name={note.icon}
            size={14}
          />
          {note.text}
        </p>
      )}
    </Card>
  );
}
