import { useState } from 'react';
import { GLUCOSE_TIME_IN_RANGE_GOAL, STEADY_DAYS } from '../config/glucose.js';
import { formatWeekday } from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import Icon from './Icon.jsx';
import InfoTip from './InfoTip.jsx';
import Tooltip from './Tooltip.jsx';

const COPY = Object.freeze({
  // UI labels & day markers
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
  dayLabel: (weekday, date, status) => `${weekday} ${date}, ${status}`,
  dayValue: (value) => `${value} in range`,
  dayEmpty: 'Not enough readings',

  // Multi-day messages (2+ days: streaks & week totals)
  // Exclamation + short sentence keeps trailing periods.
  // Avoids repeating "X of Y days" since the header badge already shows it.
  streakBeyondWeek: (streak) => `Unstoppable! ${streak} steady days in a row.`,
  allDaysSteady: 'A perfect week! Every single day was steady.',
  almostFullWeek: 'Impressive! Nearly every day was steady.',
  goodWeekTotal: 'On a roll! More than half your week was steady.',
  streakInWeek: (streak) =>
    `Building momentum! ${streak} steady days in a row.`,
  multipleDaysTotal: 'Building momentum! A few steady days this week.',

  // Single-day messages (1 day steady / 0 days steady)
  oneDaySteady: (weekday) => `Great start! ${weekday} was a steady day.`,
  zeroDaysSteady: 'You can do this! Ready for a fresh start today.',

  // Missing readings & disconnected state
  notEnoughReadings: 'Not enough readings yet to track these days',
  ghostHeading: 'Start a Streak',
  ghostBody:
    'Sync Nightscout and watch your daily data turn into a winning streak!',
  connectAction: 'Add Pump',
});

const CONFETTI_PARTICLES = Array.from({ length: 12 }, (_, index) => index);

const percent = (share) => `${Math.round(share * 100)}%`;

const shortDate = (date) => `${date.getMonth() + 1}/${date.getDate()}`;

// Ordered by scope: multi-day streaks/totals first, then 1 day, then 0 days.
function insight({ days, steadyCount, judgedCount, streak }) {
  if (!judgedCount) return { icon: 'Info', text: COPY.notEnoughReadings };

  // Multi-day (2+ days)
  if (streak > days.length)
    return { emoji: '🚀', text: COPY.streakBeyondWeek(streak) };
  if (steadyCount === days.length && days.length >= 2)
    return { emoji: '🏆', text: COPY.allDaysSteady };
  if (steadyCount === days.length - 1 && days.length >= 4)
    return { emoji: '✨', text: COPY.almostFullWeek };
  if (steadyCount >= STEADY_DAYS.goodWeek && steadyCount > days.length / 2)
    return { emoji: '🌟', text: COPY.goodWeekTotal };
  if (streak >= 2) return { emoji: '🔥', text: COPY.streakInWeek(streak) };
  if (steadyCount >= 2) return { emoji: '💪', text: COPY.multipleDaysTotal };

  // Single-day (1 steady day)
  if (steadyCount === 1) {
    const day = days.find(({ status }) => status === 'steady');
    return {
      emoji: '🎉',
      text: COPY.oneDaySteady(formatWeekday(day.date, { long: true })),
    };
  }

  // Zero steady days (with at least 1 judged day)
  return { emoji: '🌱', text: COPY.zeroDaysSteady };
}

// A cheer streams in word by word, with the exclamation in bold and the
// emoji typed after it as one more word, and streams again each time `replay` goes up. Screen
// readers get the whole sentence at once.
function CheerNote({ emoji, text, replay }) {
  const [, lead = '', rest = text] = text.match(/^(.*?!)\s+(.*)$/) ?? [];
  let index = 0;
  const words = (part) =>
    part.split(' ').map((word) => (
      <span
        className="steady-word"
        key={index}
        style={{ '--word-index': index++ }}>
        {word}{' '}
      </span>
    ));

  return (
    <p className="day-strip-insight steady-note">
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true" key={replay} data-replay={replay || undefined}>
        {lead && <strong>{words(lead)}</strong>}
        {words(emoji)}
        {words(rest)}
      </span>
    </p>
  );
}

export function ConfettiBurst({ replay }) {
  return (
    <span
      className="steady-confetti"
      aria-hidden="true"
      data-replay={replay || undefined}>
      {CONFETTI_PARTICLES.map((particle) => (
        <span className="steady-confetti-piece" key={particle} />
      ))}
    </span>
  );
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
  const [replays, setReplays] = useState(0);
  const [confetti, setConfetti] = useState({ dayIndex: null, replay: 0 });
  if (onConnect) return <SteadyDaysGhost onConnect={onConnect} />;
  const { days, steadyCount, judgedCount } = steadyDays;
  const firstSteadyDay = days.findIndex(({ status }) => status === 'steady');
  const note = insight(steadyDays);

  return (
    <Card
      as="section"
      className="card-steady"
      aria-labelledby="steady-heading"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setReplays((count) => count + 1);
      }}>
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
          <p className="badge badge-reward steady-count">
            {COPY.count(steadyCount, days.length)}
          </p>
        )}
      </CardHeader>

      <ul className="steady-week" aria-label={COPY.week}>
        {days.map((day, index) => {
          const weekday = formatWeekday(day.date, { long: true });
          const dateLabel = shortDate(day.date);
          return (
            <li
              className="steady-day"
              data-status={day.status}
              key={day.date.toDateString()}
              style={{ '--day-index': index }}>
              <Tooltip
                className="steady-tip"
                label={COPY.dayLabel(
                  weekday,
                  dateLabel,
                  COPY.dayStatus[day.status],
                )}
                content={
                  day.inRange === null
                    ? COPY.dayEmpty
                    : COPY.dayValue(percent(day.inRange))
                }
                align={
                  index === 0
                    ? 'start'
                    : index === days.length - 1
                      ? 'end'
                      : 'center'
                }>
                <span
                  className="steady-marker"
                  onPointerEnter={
                    day.status === 'steady'
                      ? (event) => {
                          if (event.pointerType === 'mouse')
                            setConfetti(({ replay }) => ({
                              dayIndex: index,
                              replay: replay + 1,
                            }));
                        }
                      : undefined
                  }>
                  {day.status === 'steady' &&
                    (confetti.dayIndex === null
                      ? index === firstSteadyDay
                      : confetti.dayIndex === index) && (
                      <ConfettiBurst
                        key={`${index}-${confetti.replay}`}
                        replay={confetti.replay}
                      />
                    )}
                  {day.status === 'steady' && (
                    <Icon name="Check" size={14} strokeWidth={3} />
                  )}
                </span>
              </Tooltip>
              <div className="day-strip-label" aria-hidden="true">
                <div>{formatWeekday(day.date)}</div>
                <div className="day-strip-date">{dateLabel}</div>
              </div>
            </li>
          );
        })}
      </ul>

      {note?.emoji ? (
        <CheerNote emoji={note.emoji} text={note.text} replay={replays} />
      ) : (
        note && (
          <p className="day-strip-insight">
            <Icon
              aria-hidden="true"
              className="icon-insight"
              name={note.icon}
              size={14}
            />
            {note.text}
          </p>
        )
      )}
    </Card>
  );
}
