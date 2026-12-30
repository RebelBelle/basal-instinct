import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_DAY_PART_PLURALS,
  GLUCOSE_TARGET,
  GLUCOSE_TIME_OUT_OF_RANGE_GOALS,
} from '../config/glucose.js';
import { INSULIN_BOLUS_LABEL } from '../config/insulin.js';
import {
  PATTERNS_MAX_TODAY,
  PATTERN_BASAL,
  PATTERN_BOLUS_WINDOW_MINUTES,
  PATTERN_EXTENDED_MISSES,
  PATTERN_HIGH_CAUSE,
  PATTERN_QUIET,
} from '../config/patterns.js';
import {
  PUMP_SETTINGS_DIA,
  PUMP_SETTINGS_SCHEDULES,
} from '../config/pumpSettings.js';
import {
  formatHour,
  formatList,
  formatMonthDay,
  formatSpanMinutes,
  formatTime,
  formatTimeList,
  formatTimeOfDay,
  formatTimeRange,
} from '../lib/dateFormatters.js';
import { toneClass } from '../lib/tones.js';
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import CardMeta from './CardMeta.jsx';
import Icon from './Icon.jsx';
import PatternFigure from './PatternFigure.jsx';
import Scroller from './Scroller.jsx';

const LOW = GLUCOSE_TARGET.low.toFixed(1);
const HIGH = GLUCOSE_TARGET.high.toFixed(1);
const WINDOW = formatSpanMinutes(PATTERN_BOLUS_WINDOW_MINUTES);
const { mealHours: MEAL_HOURS, stackedMeals: STACKED_MEALS } =
  PATTERN_HIGH_CAUSE;

const COPY = Object.freeze({
  heading: 'Patterns',
  spotted: (count) => `${count} Spotted for You`,
  // Sentence case: it reads as a statement, not a label
  why: 'Why we think this',
  whySettingsPending: 'What changed',
  // "Detected from your recent readings, boluses and pump settings"
  note: (sources) => `Detected from your recent ${formatList(sources)}`,
  sources: Object.freeze({
    readings: 'readings',
    boluses: 'boluses',
    settings: 'pump settings',
  }),
  hourlyLabel: 'Time in range by hour',
  // "01", so numbers line up
  number: (index) => String(index + 1).padStart(2, '0'),
  today: 'Today',
  lastDays: (days) => `Last ${days} days`,
  loading: 'Loading glucose history',
  // Only when there's no pattern at all, so the card isn't empty
  nothing: 'Nothing stands out right now',
  unavailable: "Patterns are unavailable while Nightscout can't be reached",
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
  // What happened after a bolus, said the same way on every pattern:
  // "1 in 3 corrections led to a low (< 3.9) within 3 hr"
  results: Object.freeze({
    low: `led to a low (<\u00a0${LOW}) within ${WINDOW}`,
    high: `stayed high (>\u00a0${HIGH}) ${WINDOW} later`,
    inRange: `stayed in range ${WINDOW} later`,
  }),
  result: (subject, result) => `${subject} ${result}`,
  yours: (noun) => `Your ${noun.toLowerCase()}`,
  all: 'All',
  ratio: (part, whole) => `${part} in ${whole}`,
  about: (ratio) => `About ${ratio}`,
  // The exact count behind a ratio: "4 of 12 corrections"
  counted: (count, total, noun) => `${count} of ${total} ${noun}`,
  wentLowTitle: (noun) => `Low after ${noun.toLowerCase()}`,
  stillHighTitle: (noun) => `${noun} stayed high`,
  inRangeTitle: (noun) => `${noun} landed in range`,
  // "3 hr after your meal"
  afterCaption: (noun) => `${WINDOW} after your ${noun.toLowerCase()}`,
  riseTitle: 'Quick rise, no bolus logged',
  rise: (time) => `Did you eat around ${time}?`,
  // "Less time in range between 12 PM and 5 PM"
  dayPartTitle: (when) => `Less ${COPY.timeInRange} ${when}`,
  timeInRange: 'time in range',
  dayPartSpan: (from, to) => `between ${from} and ${to}`,
  readings: (count) => `${count} readings`,
  // "39% of afternoon and 31% of evening time above 10.0 (goal: under 25%)"
  dayPart: (shares, direction, goal) =>
    `${shares} time ${direction === 'low' ? `below ${LOW}` : `above ${HIGH}`} (goal: under ${goal}%)`,
  dayPartShare: (percent, part) => `${percent}% of ${part}`,
  basalLowTitle: 'Lows between meals',
  basalLow: (low, total) =>
    `Below ${LOW} in ${low} of ${total} stretches with no meal bolus`,
  basalHighTitle: 'Rising between meals',
  basalHigh: (high, total) =>
    `Drifted up or got an ${INSULIN_BOLUS_LABEL.automatic.one.toLowerCase()} in ${high} of ${total} stretches with no meal bolus`,
  // Receipts add only what the rows above don't already say
  // "6.0 → 11.0 by 3:00 PM"
  riseSpan: (from, to, end) => `${from} → ${to} by ${end}`,
  bolusOthers: (counts) => `Others: ${counts}`,
  bolusCount: (count, state) => `${count} ${state}`,
  bolusStates: Object.freeze({
    low: `below ${LOW}`,
    high: `above ${HIGH}`,
    inRange: 'in range',
  }),
  // "Mostly after meals: 93% of these highs came within 3 hours of a carb
  // bolus, 21% after 2 or more"
  causeLeads: Object.freeze({
    meals: 'Mostly after meals: ',
    'between-meals': 'Mostly between meals: ',
    mixed: '',
  }),
  cause: (lead, share, stacked) =>
    `${lead}${share}% of these highs came within ${formatSpanMinutes(MEAL_HOURS * 60)} of a carb bolus${stacked === null ? '' : `, ${stacked}% after ${STACKED_MEALS} or more`}`,
  causeBetween: (count, total, drifting) =>
    `Between meals: ${count} of ${total} stretches ${drifting ? 'drifted up or corrected' : 'stayed level'}`,
  extendedNoun: 'extended meals',
  extendedMisses: Object.freeze({
    'low-during': Object.freeze({
      title: 'Extended meals often go low',
      mark: 'go low',
      result: `led to a low (<\u00a0${LOW}) during the extension`,
      next: 'Less up front is worth trying',
    }),
    'high-after': Object.freeze({
      title: 'Extended meals often end high',
      mark: 'end high',
      result: `went high (>\u00a0${HIGH}) after the extension`,
      next: 'A longer extension is worth trying',
    }),
  }),
  extendedBasis: (hours) =>
    `Meals started in range, with no other carbs until ${formatSpanMinutes(hours * 60)} after the extension`,
  // "Meals 11 AM–5 PM often stay high"
  bolusSettingTitles: Object.freeze({
    meal: Object.freeze({
      high: (hours) => `Meals${hours} often stay high`,
      low: (hours) => `Meals${hours} often go low`,
    }),
    correction: Object.freeze({
      high: (hours) => `Corrections${hours} often stay high`,
      low: (hours) => `Corrections${hours} often go low`,
    }),
  }),
  bolusSettingNouns: Object.freeze({
    meal: Object.freeze({ plural: 'meals', counted: 'meals given in range' }),
    correction: Object.freeze({
      plural: 'corrections',
      counted: 'corrections',
    }),
  }),
  driftCaption: (hours) => `typical rise over ${formatSpanMinutes(hours * 60)}`,
  basalBasis: (bolusFree, hours) =>
    `Daytime, first ${formatSpanMinutes(hours * 60)}, at least ${formatSpanMinutes(bolusFree * 60)} after a manual bolus`,
  // Tag while collecting vs. once comparing
  settingsCollectingTag: (date) => `Changed ${date}`, // e.g. "Changed May 3"
  settingsSince: (date) => `Since ${date}`,
  settingsCheckingTitle: 'Tracking your new settings',
  settingsUnavailableTitle: 'Not enough data to compare',
  // "New carb ratio: afternoons more in range"
  settingsNew: (names, result) =>
    `New ${names.length === 1 ? names[0] : 'settings'}: ${result}`,
  settingsResults: Object.freeze({
    better: 'more in range',
    worse: 'less in range',
    'more-lows': 'dip lower',
    same: 'about the same',
  }),
  settingsWholeDays: 'whole days',
  // The bars carry the numbers
  settingsInRange: 'Time in range, before and after',
  settingsBelow: (goal) =>
    `Time below ${LOW}, before and after (goal: under ${goal}%)`,
  settingsWaiting: (needed, soFar) =>
    `${needed} days of readings needed (${soFar} of ${needed})`,
  settingsUnavailable:
    'Needs a full week of readings with steady sensor wear on each side',
  // The tag already shows the days after the change
  settingsWhen: (before, days) => `Compared with ${before}, ${days} days each`,
  settingsWhenUneven: (before) => `Compared with ${before}`,
  settingsOtherBelow: (before, after) => `Below ${LOW}: ${before}% → ${after}%`,
  settingsOtherInRange: (before, after) => `In range: ${before}% → ${after}%`,

  // Receipt line
  settingsChanged: (names, dates) => `${capitalize(names)} updated ${dates}`,
  // The title of a result already names the settings
  settingsUpdated: (dates) => `Updated ${dates}`,
});

const COUNT_FORMATTER = new Intl.NumberFormat();
const MINUTE_MS = 60_000;

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// A share in small numbers: exact, or about the nearest up to fifths
function ratioFor(count, total) {
  if (count === total) return COPY.all;
  const options = [2, 3, 4, 5].flatMap((whole) =>
    Array.from({ length: whole - 1 }, (_, index) => ({
      part: index + 1,
      whole,
      gap: Math.abs((index + 1) / whole - count / total),
    })),
  );
  const { part, whole, gap } = options.reduce((best, option) =>
    option.gap < best.gap - 1e-9 ? option : best,
  );
  // Too rough to round, as with 1 in 8
  if (gap > 0.05) return COPY.ratio(count, total);
  const ratio = COPY.ratio(part, whole);
  return gap < 1e-9 ? ratio : COPY.about(ratio);
}

// "1 in 3 corrections", or "All corrections"
const ratioSubject = (count, total, noun) =>
  `${ratioFor(count, total)} ${noun}`;

// Which bolus count each title's state already states
const COUNTED = Object.freeze({
  low: 'low',
  high: 'high',
  'in-range': 'inRange',
});

const percent = (share) => Math.round(share * 100);

// Words for a settings outcome, in the same shape as the other patterns: the
// days compared, which part of the day moved, and the numbers behind it.
function describeSettings(fact) {
  const { values, status, verdict } = fact;
  const names = [
    ...new Set(
      values.ranges.map(({ name }) =>
        PUMP_SETTINGS_SCHEDULES[name].label.toLowerCase(),
      ),
    ),
    values.dia && PUMP_SETTINGS_DIA.label.toLowerCase(),
    values.profile && 'profile',
  ].filter(Boolean);
  const changedDates = formatMonthDay(fact.window.start, fact.window.end);

  if (status !== 'ready')
    return {
      tone: 'question',
      title:
        status === 'collecting'
          ? COPY.settingsCheckingTitle
          : COPY.settingsUnavailableTitle,
      tag:
        status === 'collecting'
          ? COPY.settingsCollectingTag(formatMonthDay(fact.window.end))
          : COPY.settingsSince(formatMonthDay(fact.window.end)),
      text:
        status === 'collecting'
          ? COPY.settingsWaiting(values.daysNeeded, values.daysSoFar)
          : COPY.settingsUnavailable,
      whyLabel: COPY.whySettingsPending,
      receipt: [COPY.settingsChanged(formatList(names), changedDates)],
    };

  const { before, after } = values;
  const scope = values.parts
    ? formatList(values.parts.map(({ id }) => GLUCOSE_DAY_PART_PLURALS[id]))
    : COPY.settingsWholeDays;
  const lows = verdict === 'more-lows';
  const afterDates = formatMonthDay(after.start, after.end);
  const beforeDates = formatMonthDay(before.start, before.end);
  return {
    mark: COPY.settingsResults[verdict],
    chart: {
      type: 'bars',
      shares: [before, after].map((side) => (lows ? side.below : side.inRange)),
    },
    tone:
      { better: 'in-range', worse: 'high', 'more-lows': 'low' }[verdict] ??
      'question',
    title: COPY.settingsNew(names, `${scope} ${COPY.settingsResults[verdict]}`),
    tag: afterDates,
    text: lows
      ? COPY.settingsBelow(percent(GLUCOSE_TIME_OUT_OF_RANGE_GOALS.low))
      : COPY.settingsInRange,
    receipt: [
      before.days === after.days
        ? COPY.settingsWhen(beforeDates, after.days)
        : COPY.settingsWhenUneven(beforeDates),
      lows
        ? COPY.settingsOtherInRange(
            percent(before.inRange),
            percent(after.inRange),
          )
        : COPY.settingsOtherBelow(percent(before.below), percent(after.below)),
      COPY.settingsUpdated(changedDates),
    ],
  };
}

// The words for one fact: a short title, what happened, and the times and
// numbers behind it.
function describe(fact) {
  const { values } = fact;
  if (fact.kind === 'settings-outcome') return describeSettings(fact);
  if (fact.kind === 'unlogged-rise')
    return {
      tone: 'high',
      title: COPY.riseTitle,
      mark: 'Quick rise',
      chart: {
        type: 'number',
        value: `+${(values.to - values.from).toFixed(1)}`,
        unit: GLUCOSE_TARGET.unit,
        caption: COPY.riseSpan(
          values.from.toFixed(1),
          values.to.toFixed(1),
          formatTime(fact.window.end),
        ),
      },
      tag: COPY.today,
      text: COPY.rise(formatTime(fact.window.start)),
      receipt: [],
    };
  if (fact.kind === 'bolus-outcomes') {
    const noun = COPY.noun(fact.sampleSize, values.withCarbs);
    const state =
      values.wentLow > 0
        ? 'low'
        : values.stillHigh > values.backInRange
          ? 'high'
          : 'in-range';
    const counted =
      values[
        { low: 'wentLow', high: 'stillHigh', 'in-range': 'backInRange' }[state]
      ];
    const title = {
      low: COPY.wentLowTitle,
      high: COPY.stillHighTitle,
      'in-range': COPY.inRangeTitle,
    }[state](noun);
    const single = fact.sampleSize === 1;
    const text = COPY.result(
      single
        ? COPY.yours(noun)
        : ratioSubject(counted, fact.sampleSize, noun.toLowerCase()),
      COPY.results[COUNTED[state]],
    );
    // The outcomes the text didn't count
    const others = [
      ['low', values.wentLow],
      ['high', values.stillHigh],
      ['inRange', values.backInRange],
    ]
      .filter(([key, count]) => count > 0 && key !== COUNTED[state])
      .map(([key, count]) => COPY.bolusCount(count, COPY.bolusStates[key]))
      .join(', ');
    return {
      tone: state,
      title,
      mark:
        state === 'low' ? 'Low' : state === 'high' ? 'stayed high' : 'in range',
      // One in-range bolus has no share to ring, so it shows where it landed
      chart: !single
        ? { type: 'ring', share: counted / fact.sampleSize }
        : state === 'in-range'
          ? {
              type: 'number',
              value: values.endValue.toFixed(1),
              unit: GLUCOSE_TARGET.unit,
              caption: COPY.afterCaption(noun),
            }
          : null,
      tag: COPY.today,
      text,
      receipt: [
        !single &&
          COPY.counted(
            counted,
            fact.sampleSize,
            `${noun.toLowerCase()} given in range`,
          ),
        formatTimeList(values.times),
        others && COPY.bolusOthers(others),
      ].filter(Boolean),
    };
  }
  if (fact.kind === 'day-part') {
    const parts = values.parts.map((share) => ({
      ...share,
      ...GLUCOSE_DAY_PARTS.find(({ id }) => id === share.partId),
    }));
    // Parts that touch read as one span
    const spans = parts.reduce((merged, { startHour, endHour }) => {
      const last = merged.at(-1);
      if (last?.[1] === startHour) last[1] = endHour;
      else merged.push([startHour, endHour]);
      return merged;
    }, []);
    const low = values.direction === 'low';
    const { cause } = values;
    const drifting = cause?.between?.direction === 'high';
    return {
      tone: low ? 'low' : 'high',
      mark: `Less ${COPY.timeInRange}`,
      chart: {
        type: 'hours',
        shares: values.hourly,
        highlight: spans,
        ends: [formatHour(0), formatHour(12), formatHour(0)],
        label: COPY.hourlyLabel,
      },
      // One span reads as "between", several as a list of ranges
      title: COPY.dayPartTitle(
        spans.length === 1
          ? COPY.dayPartSpan(...spans[0].map((hour) => formatHour(hour % 24)))
          : formatList(
              spans.map(([from, to]) =>
                formatTimeRange(formatHour(from), formatHour(to % 24)),
              ),
            ),
      ),
      tag: COPY.lastDays(fact.window.days),
      text: COPY.dayPart(
        formatList(
          parts.map(({ percent, label }) =>
            COPY.dayPartShare(percent, label.toLowerCase()),
          ),
        ),
        values.direction,
        values.goalPercent,
      ),
      more: cause
        ? [
            COPY.cause(
              COPY.causeLeads[cause.lead],
              percent(cause.afterMeals),
              cause.stacked === null ? null : percent(cause.stacked),
            ),
          ]
        : [],
      receipt: [
        COPY.readings(
          COUNT_FORMATTER.format(
            parts.reduce((total, { sampleSize }) => total + sampleSize, 0),
          ),
        ),
        cause?.between &&
          COPY.causeBetween(
            drifting ? cause.between.high : cause.between.steady,
            cause.between.windows,
            drifting,
          ),
      ].filter(Boolean),
    };
  }
  if (fact.kind === 'extended-misses') {
    const words = COPY.extendedMisses[values.miss];
    return {
      tone: values.miss === 'low-during' ? 'low' : 'high',
      title: words.title,
      mark: words.mark,
      chart: { type: 'ring', share: values.count / values.meals },
      tag: COPY.lastDays(values.days),
      text: COPY.result(
        ratioSubject(values.count, values.meals, COPY.extendedNoun),
        words.result,
      ),
      more: [words.next],
      receipt: [
        COPY.counted(values.count, values.meals, COPY.extendedNoun),
        formatMonthDay(values.times[0], values.times.at(-1)),
        COPY.extendedBasis(PATTERN_EXTENDED_MISSES.afterMinutes / 60),
      ],
    };
  }
  if (fact.kind === 'bolus-setting') {
    const { direction, group, segment } = values;
    const hours = segment
      ? ` ${formatTimeRange(
          formatTimeOfDay(segment.start),
          formatTimeOfDay(segment.end),
        )}`
      : '';
    return {
      tone: direction,
      title: COPY.bolusSettingTitles[group][direction](hours),
      mark: direction === 'low' ? 'go low' : 'stay high',
      chart: { type: 'ring', share: values[direction] / values.boluses },
      tag: COPY.lastDays(fact.window.days),
      // Says what the ring's share counts
      text: COPY.result(
        ratioSubject(
          values[direction],
          values.boluses,
          COPY.bolusSettingNouns[group].plural,
        ),
        COPY.results[direction],
      ),
      receipt: [
        COPY.counted(
          values[direction],
          values.boluses,
          COPY.bolusSettingNouns[group].counted,
        ),
        formatMonthDay(values.times[0], values.times.at(-1)),
      ],
    };
  }
  // Basal check between meals
  const low = values.direction === 'low';
  return {
    tone: low ? 'low' : 'high',
    title: low ? COPY.basalLowTitle : COPY.basalHighTitle,
    mark: low ? 'Lows' : 'Rising',
    chart:
      // Stretches counted for corrections alone can have no rise to show
      !low && values.typicalDrift >= 0.1
        ? {
            type: 'number',
            value: `+${values.typicalDrift.toFixed(1)}`,
            unit: GLUCOSE_TARGET.unit,
            caption: COPY.driftCaption(PATTERN_BASAL.windowHours),
          }
        : null,
    tag: COPY.lastDays(values.days),
    text: low
      ? COPY.basalLow(values.low, values.windows)
      : COPY.basalHigh(values.high, values.windows),
    receipt: [
      COPY.basalBasis(PATTERN_QUIET.bolusFreeHours, PATTERN_BASAL.windowHours),
    ],
  };
}

// The title with its key words in the pattern's color
function MarkedTitle({ title, mark, tone }) {
  const at = mark ? title.indexOf(mark) : -1;
  if (at === -1) return <strong>{title}</strong>;
  return (
    <strong>
      {title.slice(0, at)}
      <span className={toneClass(tone)}>{mark}</span>
      {title.slice(at + mark.length)}
    </strong>
  );
}

function PatternsRow({ facts }) {
  return (
    <Scroller className="patterns-list">
      {facts.map((fact, index) => (
        <PatternItem fact={fact} index={index} key={fact.id} />
      ))}
    </Scroller>
  );
}

function PatternItem({ fact, index }) {
  const {
    tone,
    title,
    mark,
    chart,
    tag,
    text,
    more = [],
    receipt,
    whyLabel,
  } = describe(fact);
  return (
    <li className="patterns-item">
      <span className="patterns-number">{COPY.number(index)}</span>
      <div className="patterns-text">
        <p className="patterns-tag">{tag}</p>
        <p className="patterns-title">
          <MarkedTitle title={title} mark={mark} tone={tone} />
        </p>
        <PatternFigure chart={chart} tone={tone}>
          <p className="patterns-detail">{text}</p>
        </PatternFigure>
        {more.map((line) => (
          <p className="patterns-detail" key={line}>
            {line}
          </p>
        ))}
        {receipt.length > 0 && (
          <details className="patterns-why">
            <summary>
              {whyLabel ?? COPY.why}
              <Icon aria-hidden="true" name="ChevronDown" size={14} />
            </summary>
            <p className="patterns-receipt">
              {receipt.map((line, index) => (
                <span key={`${index}-${line}`}>{line}</span>
              ))}
            </p>
          </details>
        )}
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
// 'not-connected', 'error' or 'ready'; `patterns` comes from summarizePatterns
// and `settingsOutcome` from summarizeSettingsOutcome.
export default function PatternsCard({
  state,
  patterns,
  settingsOutcome = null,
  now,
  onConnect,
}) {
  if (state === 'not-connected') return <PatternsGhost onConnect={onConnect} />;

  const ready = state === 'ready' && patterns;
  const facts = ready
    ? [
        ...patterns.today,
        ...(settingsOutcome ? [settingsOutcome] : []),
        ...patterns.lately,
      ]
    : [];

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
          {facts.length === 0 && (
            <p className="patterns-quiet">{COPY.nothing}</p>
          )}
          {facts.length > 0 && <PatternsRow facts={facts} />}
          <div className="patterns-footer">
            <p className="patterns-note">
              {COPY.note(
                [
                  COPY.sources.readings,
                  COPY.sources.boluses,
                  settingsOutcome && COPY.sources.settings,
                ].filter(Boolean),
              )}
            </p>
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
