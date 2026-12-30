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
  PATTERN_HIGH_CAUSE,
  PATTERN_QUIET,
} from '../config/patterns.js';
import { MEAL_CARB_UNIT, MEAL_RISE } from '../config/meals.js';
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
import Button from './Button.jsx';
import Card, { CardHeader } from './Card.jsx';
import CardMeta from './CardMeta.jsx';
import Icon from './Icon.jsx';
import PatternFigure from './PatternFigure.jsx';
import Scroller from './Scroller.jsx';

const LOW = GLUCOSE_TARGET.low.toFixed(1);
const HIGH = GLUCOSE_TARGET.high.toFixed(1);
const WINDOW_HOURS = PATTERN_BOLUS_WINDOW_MINUTES / 60;
const { mealHours: MEAL_HOURS, stackedMeals: STACKED_MEALS } =
  PATTERN_HIGH_CAUSE;
const MEAL_WINDOW_HOURS = MEAL_RISE.windowMinutes / 60;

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
  extendedLegend: Object.freeze({ extended: 'Extended', other: 'Other' }),
  start: 'Start',
  meal: 'Meal',
  hoursLater: (hours) => `${formatSpanMinutes(hours * 60)} later`,
  days: (count) => `${count} days`,
  inRangeLabel: 'In range',
  belowLabel: `Below ${LOW}`,
  // "01", so numbers line up
  number: (index) => String(index + 1).padStart(2, '0'),
  today: 'Today',
  lastDays: (days) => `Last ${days} days`,
  loading: 'Loading glucose history',
  // Only when there's no pattern at all, so the card isn't empty
  nothing: 'Nothing stands out right now',
  unavailable: "Patterns are unavailable while Nightscout can't be reached",
  // "Worth asking your care team about your carb ratio"
  careTeam: (topic) => `Worth asking your care team about ${topic}`,
  // "your carb ratio"
  yourSetting: (setting) => `your ${setting.toLowerCase()}`,
  thisChange: 'this change',
  thoseHours: ' for those hours',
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
  // Only boluses given in range are counted, so the line says so:
  // "2 of 3 meals given in range", "Your bolus given in range"
  bolusSubject: (count, total, noun) =>
    total === 1
      ? `Your ${noun.toLowerCase()} given in range`
      : `${count} of ${total} ${noun.toLowerCase()} given in range`,
  bolusVerb: (total) => (total === 1 ? 'was' : 'were'),
  wentLowTitle: (noun) => `Low after ${noun.toLowerCase()}`,
  wentLow: (subject) =>
    `${subject} went below ${LOW} within ${WINDOW_HOURS} hours`,
  stillHighTitle: (noun) => `${noun} stayed high`,
  stillHigh: (subject, verb) =>
    `${subject} ${verb} above ${HIGH} ${WINDOW_HOURS} hours later`,
  inRangeTitle: (noun) => `${noun} landed in range`,
  inRange: (subject, verb) =>
    `${subject} ${verb} still in range ${WINDOW_HOURS} hours later`,
  riseTitle: 'Quick rise, no bolus logged',
  rise: (time) => `Did you eat around ${time}?`,
  // "Less time in range between 12 PM and 5 PM"
  dayPartTitle: (hours) => `Less ${COPY.timeInRange} between ${hours}`,
  timeInRange: 'time in range',
  dayPartSpan: (from, to) => `${from} and ${to}`,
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
  riseGlucose: (from, to, end) =>
    `${from} → ${to} ${GLUCOSE_TARGET.unit} by ${end}`,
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
    `${lead}${share}% of these highs came within ${MEAL_HOURS} hours of a carb bolus${stacked === null ? '' : `, ${stacked}% after ${STACKED_MEALS} or more`}`,
  // "Rising between meals: worth asking your care team about your basal rate"
  causeAsk: (setting) =>
    `Rising between meals: worth asking your care team about your ${setting.toLowerCase()}`,
  causeBetween: (count, total, drifting) =>
    `Between meals: ${count} of ${total} stretches ${drifting ? 'drifted up or corrected' : 'stayed level'}`,
  extendedTitles: Object.freeze({
    later: 'Extended meals peak later',
    sooner: 'Extended meals peak sooner',
    higher: 'Extended meals rise higher',
    lower: 'Extended meals rise less',
  }),
  // "Typical rise 3.2 mmol/L after 2 hr 10 min with an extended bolus, vs
  // 4.5 mmol/L after 1 hr 15 min for other meals"
  extended: (extended, other) =>
    `Typical rise ${extended} with an extended bolus, vs ${other} for other meals`,
  extendedRise: (rise, minutes) =>
    `${rise.toFixed(1)} ${GLUCOSE_TARGET.unit}${minutes === null ? '' : ` after ${formatSpanMinutes(minutes, { withMinutes: true })}`}`,
  extendedCounts: (extended, other, extendedCarbs, otherCarbs) =>
    `${extended} extended, ${other} other; typical carbs ${extendedCarbs} vs ${otherCarbs} ${MEAL_CARB_UNIT}`,
  extendedBasis: `Meals started in range, with a full ${MEAL_WINDOW_HOURS}-hour window`,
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
    meal: 'meal boluses given in range',
    correction: 'correction boluses',
  }),
  // "7 of 12 meal boluses given in range were above 10.0 3 hours later"
  bolusSetting: (count, total, noun, direction) =>
    `${count} of ${total} ${noun} ${direction === 'low' ? `went below ${LOW} within ${WINDOW_HOURS} hours` : `were above ${HIGH} ${WINDOW_HOURS} hours later`}`,
  driftGlucose: (drift) =>
    `Typical rise ${drift.toFixed(1)} ${GLUCOSE_TARGET.unit}`,
  basalBasis: (bolusFree, hours) =>
    `Daytime, first ${hours} hours, ${bolusFree}+ hours after a manual bolus`,
  // Tag while collecting vs. once comparing
  settingsCollectingTag: (date) => `Changed ${date}`, // e.g. "Changed May 3"
  settingsSince: (date) => `Since ${date}`,
  settingsCheckingTitle: 'Tracking your new settings',
  settingsUnavailableTitle: 'Not enough data to compare',
  // "New carb ratio: afternoons more in range"
  settingsNew: (names, result) =>
    `New ${names.length === 1 ? names[0] : 'settings'}: ${result}`,
  settingsTitles: Object.freeze({
    better: (scope) => `${scope} more in range`,
    worse: (scope) => `${scope} less in range`,
    'more-lows': (scope) => `${scope} dip lower`,
    same: (scope) => `${scope} about the same`,
  }),
  settingsWholeDays: 'whole days',
  // "Time in range is up from 58% to 70%"
  settingsInRange: (before, after) =>
    before === after
      ? `Time in range held at ${after}%`
      : `Time in range is ${after > before ? 'up' : 'down'} from ${before}% to ${after}%`,
  settingsBelow: (before, after, goal) =>
    `Time below ${LOW} is up from ${before}% to ${after}% (goal: under ${goal}%)`,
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
    mark: scope,
    chart: {
      type: 'periods',
      periods: [
        [before, 'muted'],
        [after, null],
      ].map(([side, tone]) => ({
        share: lows ? side.below : side.inRange,
        daily: side.daily.map((day) =>
          day ? day[lows ? 'below' : 'inRange'] : null,
        ),
        label: COPY.days(side.days),
        tone,
      })),
      caption: lows ? COPY.belowLabel : COPY.inRangeLabel,
    },
    tone:
      { better: 'in-range', worse: 'high', 'more-lows': 'low' }[verdict] ??
      'question',
    title: COPY.settingsNew(names, COPY.settingsTitles[verdict](scope)),
    tag: afterDates,
    text: lows
      ? COPY.settingsBelow(
          percent(before.below),
          percent(after.below),
          percent(GLUCOSE_TIME_OUT_OF_RANGE_GOALS.low),
        )
      : COPY.settingsInRange(percent(before.inRange), percent(after.inRange)),
    more: ['worse', 'more-lows'].includes(verdict)
      ? [COPY.careTeam(COPY.thisChange)]
      : [],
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
      tone: 'question',
      title: COPY.riseTitle,
      mark: 'Quick rise',
      chart: {
        type: 'curve',
        series: [{ values: values.curve }],
        ends: [formatTime(fact.window.start), formatTime(fact.window.end)],
      },
      tag: COPY.today,
      text: COPY.rise(formatTime(fact.window.start)),
      receipt: [
        COPY.riseGlucose(
          values.from.toFixed(1),
          values.to.toFixed(1),
          formatTime(fact.window.end),
        ),
      ],
    };
  if (fact.kind === 'bolus-outcomes') {
    const noun = COPY.noun(fact.sampleSize, values.withCarbs);
    const share = (count) => COPY.bolusSubject(count, fact.sampleSize, noun);
    const verb = COPY.bolusVerb(fact.sampleSize);
    const [title, text, state] = values.wentLow
      ? [COPY.wentLowTitle(noun), COPY.wentLow(share(values.wentLow)), 'low']
      : values.stillHigh > values.backInRange
        ? [
            COPY.stillHighTitle(noun),
            COPY.stillHigh(share(values.stillHigh), verb),
            'high',
          ]
        : [
            COPY.inRangeTitle(noun),
            COPY.inRange(share(values.backInRange), verb),
            'in-range',
          ];
    // The outcomes the text didn't count
    const others = [
      ['low', values.wentLow],
      ['high', values.stillHigh],
      ['inRange', values.backInRange],
    ]
      .filter(([key, count]) => count > 0 && key !== COUNTED[state])
      .map(([key, count]) => COPY.bolusCount(count, COPY.bolusStates[key]))
      .join(', ');
    const counted =
      values[
        { low: 'wentLow', high: 'stillHigh', 'in-range': 'backInRange' }[state]
      ];
    return {
      tone: state,
      title,
      mark: state === 'low' ? 'Low' : state === 'high' ? 'high' : 'in range',
      chart:
        fact.sampleSize > 1
          ? { type: 'ring', share: counted / fact.sampleSize }
          : null,
      tag: COPY.today,
      text,
      receipt: [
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
      mark: COPY.timeInRange,
      chart: {
        type: 'hours',
        shares: values.hourly,
        highlight: spans,
        ends: [formatHour(0), formatHour(12), formatHour(0)],
        label: COPY.hourlyLabel,
      },
      title: COPY.dayPartTitle(
        formatList(
          spans.map(([from, to]) =>
            COPY.dayPartSpan(formatHour(from), formatHour(to % 24)),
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
            cause.ask &&
              COPY.causeAsk(PUMP_SETTINGS_SCHEDULES[cause.ask].label),
          ].filter(Boolean)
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
  if (fact.kind === 'extended-meals') {
    const { extended, other } = values;
    return {
      tone: 'question',
      title: COPY.extendedTitles[values.peak ?? values.rise],
      mark: 'Extended meals',
      chart: {
        type: 'curve',
        series: [
          {
            values: other.curve,
            tone: 'muted',
            label: COPY.extendedLegend.other,
          },
          { values: extended.curve, label: COPY.extendedLegend.extended },
        ],
        ends: [COPY.meal, COPY.hoursLater(MEAL_WINDOW_HOURS)],
      },
      tag: COPY.lastDays(values.days),
      text: COPY.extended(
        COPY.extendedRise(extended.rise, extended.minutesToPeak),
        COPY.extendedRise(other.rise, other.minutesToPeak),
      ),
      receipt: [
        COPY.extendedCounts(
          extended.meals,
          other.meals,
          Math.round(extended.carbs),
          Math.round(other.carbs),
        ),
        COPY.extendedBasis,
      ],
    };
  }
  if (fact.kind === 'bolus-setting') {
    const { direction, group, segment } = values;
    const setting = PUMP_SETTINGS_SCHEDULES[values.setting].label;
    const hours = segment
      ? ` ${formatTimeRange(
          formatTimeOfDay(segment.start),
          formatTimeOfDay(segment.end),
        )}`
      : '';
    return {
      tone: direction,
      title: COPY.bolusSettingTitles[group][direction](hours),
      mark: group === 'meal' ? 'Meals' : 'Corrections',
      chart: { type: 'ring', share: values[direction] / values.boluses },
      tag: COPY.lastDays(fact.window.days),
      // Says what the ring's share counts
      text: COPY.bolusSetting(
        values[direction],
        values.boluses,
        COPY.bolusSettingNouns[group],
        direction,
      ),
      // The title already gives the hours
      more: [
        COPY.careTeam(
          `${COPY.yourSetting(setting)}${segment ? COPY.thoseHours : ''}`,
        ),
      ],
      receipt: [formatMonthDay(values.times[0], values.times.at(-1))],
    };
  }
  // Basal check between meals
  const low = values.direction === 'low';
  return {
    tone: low ? 'low' : 'high',
    title: low ? COPY.basalLowTitle : COPY.basalHighTitle,
    mark: low ? 'Lows' : 'Rising',
    chart: {
      type: 'curve',
      series: [{ values: values.curve }],
      ends: [COPY.start, COPY.hoursLater(PATTERN_BASAL.windowHours)],
    },
    tag: COPY.lastDays(values.days),
    text: low
      ? COPY.basalLow(values.low, values.windows)
      : COPY.basalHigh(values.high, values.windows),
    more: [
      COPY.careTeam(COPY.yourSetting(PUMP_SETTINGS_SCHEDULES.basal.label)),
    ],
    receipt: [
      !low &&
        values.typicalDrift !== null &&
        COPY.driftGlucose(values.typicalDrift),
      COPY.basalBasis(PATTERN_QUIET.bolusFreeHours, PATTERN_BASAL.windowHours),
    ].filter(Boolean),
  };
}

// The title with its key words in the pattern's color
function MarkedTitle({ title, mark, tone }) {
  const at = mark ? title.indexOf(mark) : -1;
  if (at === -1) return <strong>{title}</strong>;
  return (
    <strong>
      {title.slice(0, at)}
      <span className={`patterns-tone-${tone}`}>{mark}</span>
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
        <PatternFigure chart={chart} tone={tone} title={title}>
          <p className="patterns-detail">{text}</p>
        </PatternFigure>
        {more.map((line) => (
          <p className="patterns-detail" key={line}>
            {line}
          </p>
        ))}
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
