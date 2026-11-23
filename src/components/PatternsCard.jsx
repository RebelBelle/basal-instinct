import { useEffect, useRef, useState } from 'react';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_DAY_PART_PLURALS,
  GLUCOSE_TARGET,
} from '../config/glucose.js';
import {
  PATTERNS_MAX_TODAY,
  PATTERN_BASAL,
  PATTERN_BOLUS_WINDOW_MINUTES,
  PATTERN_QUIET,
} from '../config/patterns.js';
import {
  formatHour,
  formatTime,
  formatTimeList,
} from '../lib/dateFormatters.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import CardMeta from './CardMeta.jsx';
import Icon from './Icon.jsx';

const LOW = GLUCOSE_TARGET.low.toFixed(1);
const HIGH = GLUCOSE_TARGET.high.toFixed(1);
const WINDOW_HOURS = PATTERN_BOLUS_WINDOW_MINUTES / 60;

const COPY = Object.freeze({
  heading: 'Patterns',
  spotted: (count) => `${count} Spotted for You`,
  // Sentence case: it reads as a statement, not a label
  why: 'Why we think this',
  note: 'Detected from your recent readings and boluses',
  // "01", so numbers line up
  number: (index) => String(index + 1).padStart(2, '0'),
  today: 'Today',
  lastDays: (days) => `Last ${days} days`,
  loading: 'Loading glucose history',
  nothing: 'Nothing stood out so far today',
  unavailable: "Patterns are unavailable while Nightscout can't be reached",
  careTeam: 'Worth raising with your care team',
  ghostHeading: 'Spot Patterns',
  ghostBody: 'Sync Nightscout to spot patterns in your readings and boluses',
  connectAction: 'Add Pump',
  // "Meal", "Boluses"
  noun: (total, withCarbs) =>
    withCarbs
      ? total === 1
        ? 'Meal'
        : 'Meals'
      : total === 1
        ? 'Bolus'
        : 'Boluses',
  // "your meal", "all 3 of your boluses", "2 of your 3 meals"
  ofYour: (count, total, noun) => {
    const lower = noun.toLowerCase();
    if (total === 1) return `your ${lower}`;
    if (count === total) return `all ${total} of your ${lower}`;
    return `${count} of your ${total} ${lower}`;
  },
  wentLowTitle: (noun) => `Low after ${noun.toLowerCase()}`,
  wentLow: (share) =>
    `Below ${LOW} within ${WINDOW_HOURS} hours after ${share}`,
  stillHighTitle: (noun) => `${noun} stayed high`,
  stillHigh: (share) =>
    `${capitalize(share)} left you above ${HIGH} after ${WINDOW_HOURS} hours`,
  inRangeTitle: (noun) => `${noun} landed in range`,
  inRange: (share) =>
    `${capitalize(share)} left you in range after ${WINDOW_HOURS} hours`,
  riseTitle: 'Quick rise, no bolus logged',
  rise: (time) => `Did you eat around ${time}?`,
  dayPartHighTitle: (parts) => `${capitalize(parts)} run high`,
  dayPartLowTitle: (parts) => `${capitalize(parts)} dip low`,
  dayPart: (part, direction, percent, goal) =>
    `${percent}% of ${part} time ${direction === 'low' ? `below ${LOW}` : `above ${HIGH}`} (goal: under ${goal}%)`,
  basalLowTitle: 'Lows between meals',
  basalLow: (low, total) =>
    `Below ${LOW} in ${low} of ${total} stretches with no meal bolus`,
  basalHighTitle: 'Rising between meals',
  basalHigh: (high, total) =>
    `Drifted up or Control-IQ corrected in ${high} of ${total} stretches with no meal bolus`,
  // Every receipt has three lines, When, Glucose and Basis, so they compare
  // at a glance.
  // New kinds of insight (meals, infusion sites) may need their own format.
  receipt: (when, glucose, basis) => [when, glucose, basis],
  riseWhen: (start, end) => `${start}–${end}`,
  riseGlucose: (from, to) => `${from} → ${to} ${GLUCOSE_TARGET.unit}`,
  riseBasis: 'No bolus from an hour before',
  bolusGlucose: (counts) => `${counts} at ${WINDOW_HOURS} hours`,
  bolusCount: (count, state) => `${count} ${state}`,
  bolusStates: Object.freeze({
    low: `below ${LOW}`,
    high: `above ${HIGH}`,
    inRange: 'in range',
  }),
  bolusBasis: 'Boluses that started in range',
  dayPartWhen: (from, to, days) => `${from}–${to}, last ${days} days`,
  dayPartGlucose: (percent, direction, readings) =>
    `${percent}% of ${readings} readings ${direction === 'low' ? `below ${LOW}` : `above ${HIGH}`}`,
  dayPartBasis: (goal) => `Consensus goal under ${goal}%`,
  basalWhen: (days) => `Daytime, last ${days} days`,
  basalGlucose: (count, total, low) =>
    `${count} of ${total} stretches ${low ? `below ${LOW}` : 'drifted up or corrected'}`,
  driftGlucose: (drift) =>
    `typical rise ${drift.toFixed(1)} ${GLUCOSE_TARGET.unit}`,
  basalBasis: (bolusFree, hours) =>
    `First ${hours} hours, ${bolusFree}+ hours after a manual bolus`,
});

const COUNT_FORMATTER = new Intl.NumberFormat();
const MINUTE_MS = 60_000;

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The words for one fact: a short title, what happened, and the times and
// numbers behind it.
function describe(fact) {
  const { values } = fact;
  if (fact.kind === 'unlogged-rise')
    return {
      icon: 'ArrowUpRight',
      tone: 'question',
      title: COPY.riseTitle,
      tag: COPY.today,
      text: COPY.rise(formatTime(fact.window.start)),
      receipt: COPY.receipt(
        COPY.riseWhen(
          formatTime(fact.window.start),
          formatTime(fact.window.end),
        ),
        COPY.riseGlucose(values.from.toFixed(1), values.to.toFixed(1)),
        COPY.riseBasis,
      ),
    };
  if (fact.kind === 'bolus-outcomes') {
    const noun = COPY.noun(fact.sampleSize, values.withCarbs);
    const share = (count) => COPY.ofYour(count, fact.sampleSize, noun);
    const [title, text, state] = values.wentLow
      ? [COPY.wentLowTitle(noun), COPY.wentLow(share(values.wentLow)), 'low']
      : values.stillHigh > values.backInRange
        ? [
            COPY.stillHighTitle(noun),
            COPY.stillHigh(share(values.stillHigh)),
            'high',
          ]
        : [
            COPY.inRangeTitle(noun),
            COPY.inRange(share(values.backInRange)),
            'in-range',
          ];
    return {
      icon: 'Droplet',
      tone: state,
      title,
      tag: COPY.today,
      text,
      receipt: COPY.receipt(
        formatTimeList(values.times),
        COPY.bolusGlucose(
          [
            [values.wentLow, COPY.bolusStates.low],
            [values.stillHigh, COPY.bolusStates.high],
            [values.backInRange, COPY.bolusStates.inRange],
          ]
            .filter(([count]) => count > 0)
            .map(([count, state]) => COPY.bolusCount(count, state))
            .join(', '),
        ),
        COPY.bolusBasis,
      ),
    };
  }
  if (fact.kind === 'day-part') {
    const part = GLUCOSE_DAY_PARTS.find(({ id }) => id === values.partId);
    const plural = GLUCOSE_DAY_PART_PLURALS[values.partId];
    const low = values.direction === 'low';
    return {
      icon: values.partId === 'evening' ? 'Moon' : 'Sun',
      tone: low ? 'low' : 'high',
      title: low ? COPY.dayPartLowTitle(plural) : COPY.dayPartHighTitle(plural),
      tag: COPY.lastDays(fact.window.days),
      text: COPY.dayPart(
        part.label.toLowerCase(),
        values.direction,
        values.percent,
        values.goalPercent,
      ),
      receipt: COPY.receipt(
        COPY.dayPartWhen(
          formatHour(part.startHour),
          formatHour(part.endHour % 24),
          fact.window.days,
        ),
        COPY.dayPartGlucose(
          values.percent,
          values.direction,
          COUNT_FORMATTER.format(fact.sampleSize),
        ),
        COPY.dayPartBasis(values.goalPercent),
      ),
    };
  }
  // Basal check between meals
  const low = values.direction === 'low';
  return {
    icon: 'Clock',
    tone: low ? 'low' : 'high',
    title: low ? COPY.basalLowTitle : COPY.basalHighTitle,
    tag: COPY.lastDays(values.days),
    text: low
      ? COPY.basalLow(values.low, values.windows)
      : COPY.basalHigh(values.high, values.windows),
    receipt: COPY.receipt(
      COPY.basalWhen(values.days),
      [
        COPY.basalGlucose(low ? values.low : values.high, values.windows, low),
        !low &&
          values.typicalDrift !== null &&
          COPY.driftGlucose(values.typicalDrift),
      ]
        .filter(Boolean)
        .join(', '),
      COPY.basalBasis(PATTERN_QUIET.bolusFreeHours, PATTERN_BASAL.windowHours),
    ),
  };
}

// The patterns in one row that scrolls sideways when they don't fit, with a
// bar below showing which part of the row is in view. The bar is decorative:
// touch, trackpad and keyboard focus scroll the row itself.
function PatternsRow({ facts }) {
  const listRef = useRef(null);
  const [thumb, setThumb] = useState(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const update = () => {
      const { clientWidth, scrollLeft, scrollWidth } = list;
      setThumb(
        scrollWidth > clientWidth + 1
          ? { size: clientWidth / scrollWidth, start: scrollLeft / scrollWidth }
          : null,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, [facts.length]);

  return (
    <div className="patterns-row">
      <ul className="patterns-list" ref={listRef}>
        {facts.map((fact, index) => (
          <PatternItem fact={fact} index={index} key={fact.id} />
        ))}
      </ul>
      {thumb && (
        <span className="patterns-scroll" aria-hidden="true">
          <span
            className="patterns-scroll-thumb"
            style={{
              '--scroll-thumb-size': thumb.size,
              '--scroll-thumb-start': thumb.start,
            }}
          />
        </span>
      )}
    </div>
  );
}

function PatternItem({ fact, index }) {
  const { icon, tone, title, tag, text, receipt } = describe(fact);
  return (
    <li className="patterns-item">
      <span className="patterns-number">{COPY.number(index)}</span>
      <div className="patterns-text">
        <p className="patterns-tag">{tag}</p>
        <p className="patterns-title">
          <strong>{title}</strong>
          <span
            className={`icon-pattern icon-pattern-${tone}`}
            aria-hidden="true">
            <Icon name={icon} size={14} />
          </span>
        </p>
        <p className="patterns-detail">{text}</p>
        <details className="patterns-why">
          <summary>
            {COPY.why}
            <Icon aria-hidden="true" name="ChevronDown" size={14} />
          </summary>
          <p className="patterns-receipt">
            {receipt.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        </details>
      </div>
    </li>
  );
}

function PatternsSkeleton() {
  return (
    <div className="patterns-body" aria-hidden="true">
      {Array.from({ length: PATTERNS_MAX_TODAY }, (_, index) => (
        <div className="patterns-skeleton" key={index}>
          <span className="skeleton skeleton-label" />
          <span className="skeleton skeleton-detail" />
        </div>
      ))}
    </div>
  );
}

// A see-through card that pitches patterns until Nightscout is connected,
// since every check needs boluses or glucose history.
function PatternsGhost({ onConnect }) {
  return (
    <Card
      as="section"
      className="card-patterns card-ghost"
      aria-labelledby="patterns-heading">
      <CardHeader
        id="patterns-heading"
        level="h3"
        icon="Sparkles"
        title={COPY.ghostHeading}
      />
      <p className="today-detail">{COPY.ghostBody}</p>
      <Button variant="secondary" onClick={onConnect}>
        {COPY.connectAction}
      </Button>
    </Card>
  );
}

// Observations computed from today's readings and boluses, plus what keeps
// happening over the last two weeks. Each row keeps its
// receipts behind Why We Think This. `state` is 'loading',
// 'not-connected', 'error' or 'ready'; `patterns` comes from summarizePatterns.
export default function PatternsCard({ state, patterns, now, onConnect }) {
  if (state === 'not-connected') return <PatternsGhost onConnect={onConnect} />;

  const ready = state === 'ready' && patterns;
  const facts = ready ? [...patterns.today, ...patterns.lately] : [];
  const needsCareTeam = Boolean(
    patterns?.lately.some(({ kind }) => kind === 'basal-check'),
  );

  return (
    <Card
      as="section"
      className="card-patterns"
      aria-labelledby="patterns-heading"
      aria-busy={state === 'loading' || undefined}>
      <CardHeader
        id="patterns-heading"
        level="h3"
        icon="Sparkles"
        title={COPY.heading}>
        {facts.length > 0 && (
          <span className="badge badge-reward">
            {COPY.spotted(facts.length)}
          </span>
        )}
      </CardHeader>
      {state === 'loading' ? (
        <>
          <span className="visually-hidden" role="status">
            {COPY.loading}
          </span>
          <PatternsSkeleton />
        </>
      ) : !ready ? (
        <p className="day-strip-insight" role="status">
          <Icon
            aria-hidden="true"
            className="icon-insight"
            name="Info"
            size={14}
          />
          {COPY.unavailable}
        </p>
      ) : (
        <div className="patterns-body">
          {patterns.today.length === 0 && (
            <p className="patterns-quiet">{COPY.nothing}</p>
          )}
          {facts.length > 0 && <PatternsRow facts={facts} />}
          {needsCareTeam && (
            <p className="patterns-care">
              <Icon
                aria-hidden="true"
                className="icon-insight"
                name="Lightbulb"
                size={14}
              />
              {COPY.careTeam}
            </p>
          )}
          <div className="patterns-footer">
            <p className="patterns-note">{COPY.note}</p>
            {patterns.pumpSyncedAt && (
              <CardMeta
                updatedAt={patterns.pumpSyncedAt}
                ageMinutes={Math.floor(
                  (now - patterns.pumpSyncedAt) / MINUTE_MS,
                )}
              />
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
