import { useState } from 'react';
import { GLUCOSE_TIME_IN_RANGE_GOAL, STEADY_DAYS } from '../config/glucose.js';
import { formatWeekday } from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import Icon from './Icon.jsx';
import InfoTip from './InfoTip.jsx';
import Tooltip from './Tooltip.jsx';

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
  dayLabel: (weekday, status) => `${weekday}, ${status}`,
  dayValue: (value) => `${value} in range`,
  dayEmpty: 'Not enough readings',
  // Exclamation plus a short sentence, so these keep their periods
  unstoppable: (streak) => `Unstoppable! ${streak} steady days in a row.`,
  perfect: 'A perfect week! Every single day was steady.',
  onARoll: (streak) => `You’re on a roll! ${streak} steady days in a row.`,
  lookingGood: (steady, days) =>
    `Looking good! ${steady} out of ${days} steady days.`,
  solidProgress: (steady) => `Solid progress! ${steady} steady days this week.`,
  greatStart: (weekday) => `Great start! ${weekday} was a steady day.`,
  freshStart: 'You can do this! Ready for a fresh start today.',
  notEnough: 'Not enough readings yet to judge these days',
  ghostHeading: 'Start a Streak',
  ghostBody:
    'Sync Nightscout and watch your daily data turn into a winning streak!',
  connectAction: 'Add Pump',
});

const percent = (share) => `${Math.round(share * 100)}%`;

// One cheering note for the week, the biggest win first. A streak longer
// than the week outranks a perfect week; a streak of exactly the week is one.
function insight({ days, steadyCount, judgedCount, streak }) {
  if (!judgedCount) return { icon: 'Info', text: COPY.notEnough };
  if (streak > days.length)
    return { emoji: '🚀', text: COPY.unstoppable(streak) };
  if (steadyCount === days.length) return { emoji: '🏆', text: COPY.perfect };
  if (streak >= 2) return { emoji: '🔥', text: COPY.onARoll(streak) };
  if (steadyCount >= STEADY_DAYS.goodWeek)
    return {
      emoji: '🌟',
      text: COPY.lookingGood(steadyCount, days.length),
    };
  if (steadyCount >= 2)
    return { emoji: '💪', text: COPY.solidProgress(steadyCount) };
  if (steadyCount === 1) {
    const day = days.find(({ status }) => status === 'steady');
    return {
      emoji: '🎉',
      text: COPY.greatStart(formatWeekday(day.date, { long: true })),
    };
  }
  return { emoji: '🌱', text: COPY.freshStart };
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
  if (onConnect) return <SteadyDaysGhost onConnect={onConnect} />;
  const { days, steadyCount, judgedCount } = steadyDays;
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
          return (
            <li
              className="steady-day"
              data-status={day.status}
              key={day.date.toDateString()}
              style={{ '--day-index': index }}>
              <Tooltip
                className="steady-tip"
                label={COPY.dayLabel(weekday, COPY.dayStatus[day.status])}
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
                <span className="steady-marker">
                  {day.status === 'steady' && (
                    <Icon name="Check" size={14} strokeWidth={3} />
                  )}
                </span>
              </Tooltip>
              <span className="day-strip-label" aria-hidden="true">
                {formatWeekday(day.date)}
              </span>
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
