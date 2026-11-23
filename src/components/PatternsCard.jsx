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
import Icon from './Icon.jsx';

const LOW = GLUCOSE_TARGET.low.toFixed(1);
const HIGH = GLUCOSE_TARGET.high.toFixed(1);
const WINDOW_HOURS = PATTERN_BOLUS_WINDOW_MINUTES / 60;

const COPY = Object.freeze({
  heading: 'Patterns',
  generated: 'Spotted for You',
  why: 'Why We Think This',
  today: 'Today',
  lastDays: (days) => `Last ${days} days`,
  loading: 'Loading glucose history',
  nothing: 'Nothing stood out so far today',
  unavailable: "Patterns are unavailable while Nightscout can't be reached",
  careTeam: 'Worth raising with your care team',
  synced: (time) => `Boluses checked through ${time}`,
  noPumpToday: 'No pump data yet today, so boluses aren’t checked',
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
  riseReceipt: (start, end, from, to) =>
    `${start}–${end} · ${from} → ${to} ${GLUCOSE_TARGET.unit} · no manual bolus from an hour before`,
  dayPartHighTitle: (parts) => `${capitalize(parts)} run high`,
  dayPartLowTitle: (parts) => `${capitalize(parts)} dip low`,
  dayPart: (part, direction, percent, goal) =>
    `${percent}% of ${part} time ${direction === 'low' ? `below ${LOW}` : `above ${HIGH}`} (goal: under ${goal}%)`,
  dayPartReceipt: (from, to, days) =>
    `${from}–${to} each day over the last ${days} days`,
  basalLowTitle: 'Lows between meals',
  basalLow: (low, total) =>
    `Below ${LOW} in ${low} of ${total} stretches with no meal bolus`,
  basalHighTitle: 'Rising between meals',
  basalHigh: (high, total) =>
    `Drifted up or Control-IQ corrected in ${high} of ${total} stretches with no meal bolus`,
  basalReceipt: (hours, bolusFree) =>
    `First ${hours} hours of each stretch, ${bolusFree}+ hours after a manual bolus`,
  bolusReceipt: (times) =>
    `Checked ${WINDOW_HOURS} hours after each bolus at ${times}`,
  driftReceipt: (drift) =>
    `typical rise ${drift.toFixed(1)} ${GLUCOSE_TARGET.unit}`,
});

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
      receipt: COPY.riseReceipt(
        formatTime(fact.window.start),
        formatTime(fact.window.end),
        values.from.toFixed(1),
        values.to.toFixed(1),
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
      receipt: COPY.bolusReceipt(formatTimeList(values.times)),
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
      receipt: COPY.dayPartReceipt(
        formatHour(part.startHour),
        formatHour(part.endHour % 24),
        fact.window.days,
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
    receipt: [
      COPY.basalReceipt(
        PATTERN_BASAL.windowHours,
        PATTERN_QUIET.bolusFreeHours,
      ),
      !low &&
        values.typicalDrift !== null &&
        COPY.driftReceipt(values.typicalDrift),
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

function PatternItem({ fact }) {
  const { icon, tone, title, tag, text, receipt } = describe(fact);
  return (
    <li className="patterns-item">
      <span className={`icon-pattern icon-pattern-${tone}`} aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
      <div className="patterns-text">
        <p className="patterns-title">
          <strong>{title}</strong>
          <span className="patterns-tag">{tag}</span>
        </p>
        <p className="patterns-detail">{text}</p>
        <details className="patterns-why">
          <summary>
            {COPY.why}
            <Icon aria-hidden="true" name="ChevronDown" size={14} />
          </summary>
          <p className="patterns-receipt">{receipt}</p>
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

  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const ready = state === 'ready' && patterns;
  const syncedToday =
    patterns?.pumpSyncedAt && patterns.pumpSyncedAt >= dayStart;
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
        <span className="card-badge patterns-generated">{COPY.generated}</span>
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
          {facts.length > 0 && (
            <ul className="patterns-list">
              {facts.map((fact) => (
                <PatternItem fact={fact} key={fact.id} />
              ))}
            </ul>
          )}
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
          <p className="patterns-sync">
            {syncedToday
              ? COPY.synced(formatTime(patterns.pumpSyncedAt))
              : COPY.noPumpToday}
          </p>
        </div>
      )}
    </Card>
  );
}
