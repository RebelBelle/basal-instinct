import { Fragment, useEffect, useRef, useState } from 'react';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_HISTORY,
  GLUCOSE_STATES,
  GLUCOSE_TIME_IN_RANGE_GOAL,
  STEADY_DAYS,
} from '../config/glucose.js';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

const LONGEST_PERIOD = Math.max(...GLUCOSE_HISTORY.periods);
const SHORTEST_PERIOD = Math.min(...GLUCOSE_HISTORY.periods);
const RANGE_GOAL = `${Math.round(GLUCOSE_TIME_IN_RANGE_GOAL * 100)}%`;

const HOW_COPY = Object.freeze({
  lead: 'Here’s how',
  payoff: 'it works.',
  stepsLabel: 'Highlights',
  back: 'Previous',
  next: 'Next',
  getStarted: 'Get Started',
  sampleBadge: 'Sample Data',
});

const HOW_STEPS = Object.freeze([
  {
    label: 'Glucose and Insulin',
    title: 'See glucose and insulin side by side',
    body: 'Dexcom Share brings in your live glucose. Use Nightscout? Your boluses and basal line up right beside it.',
  },
  {
    label: 'Steady Days',
    title: 'Celebrate your steady days',
    body: `Count the days you spend ${RANGE_GOAL} or more in range, and watch your streaks grow.`,
  },
  {
    label: 'Patterns',
    title: 'Spot what keeps repeating',
    body: `Pinpoint hidden glucose patterns across up to ${LONGEST_PERIOD} days of data, so you know exactly when your readings drift high or low.`,
  },
]);

const SOURCES = Object.freeze([
  { id: 'glucose', name: 'Dexcom Share', kind: 'Glucose' },
  { id: 'insulin', name: 'Nightscout', kind: 'Insulin' },
]);

// Made-up week for the preview, not anyone's data: true marks a steady day.
const SAMPLE_WEEK = Object.freeze([true, true, false, true, true, true, false]);
const SAMPLE_STEADY = SAMPLE_WEEK.filter(Boolean).length;
const SAMPLE_STREAK = SAMPLE_WEEK.reduce(
  ({ run, best }, steady) => {
    const next = steady ? run + 1 : 0;
    return { run: next, best: Math.max(best, next) };
  },
  { run: 0, best: 0 },
).best;

const SAMPLE_STEADY_COPY = Object.freeze({
  title: 'Steady Days',
  count: SAMPLE_STEADY,
  label: `of ${STEADY_DAYS.days} days steady`,
  streak: `${SAMPLE_STREAK} in a row`,
});

// Made-up summary for the preview, not anyone's data.
const SAMPLE_PATTERN = Object.freeze({
  meta: `Last ${SHORTEST_PERIOD} days`,
  lead: 'You ran',
  mark: 'high after dinner',
  tail: `on 4 of ${SHORTEST_PERIOD} evenings.`,
  highPart: 'evening',
  parts: ['morning', 'afternoon', 'evening'],
});

// Dashed lines into the app tile, from two inputs or from one
const CONNECTORS = Object.freeze({
  two: 'M0 24 C28 24 28 48 56 48 M0 72 C28 72 28 48 56 48',
  one: 'M0 48 H56',
});

// Every picture flows the same way: white cards, a dashed line, the app tile
function FlowScene({ connector, icon, children }) {
  return (
    <div className="how-scene">
      <div className="how-sources">{children}</div>
      <svg className="how-connector" viewBox="0 0 56 96">
        <path d={CONNECTORS[connector]} />
      </svg>
      <span className="how-tile">
        <Icon name={icon} size={52} />
      </span>
    </div>
  );
}

function SourcesScene() {
  return (
    <FlowScene connector="two" icon="Droplets">
      {SOURCES.map((source) => (
        <span key={source.id} className="how-source">
          <span className={`how-source-dot how-source-dot-${source.id}`} />
          <strong>{source.name}</strong>
          <span className="how-source-kind">{source.kind}</span>
        </span>
      ))}
    </FlowScene>
  );
}

function SteadyScene() {
  return (
    <FlowScene connector="one" icon="Trophy">
      <div className="how-card">
        <div className="how-card-header">
          <strong>{SAMPLE_STEADY_COPY.title}</strong>
          <span className="sample-badge">{HOW_COPY.sampleBadge}</span>
        </div>
        <p className="how-steady-count">
          <strong>{SAMPLE_STEADY_COPY.count}</strong> {SAMPLE_STEADY_COPY.label}
        </p>
        <div className="how-steady-week">
          {SAMPLE_WEEK.map((steady, index) => (
            // The dashboard's day marker, with its pop-in on steady days
            <span
              key={index}
              data-status={steady ? 'steady' : 'missed'}
              style={{ '--day-index': index }}>
              <span className="steady-marker">
                {steady && <Icon name="Check" size={14} strokeWidth={3} />}
              </span>
            </span>
          ))}
        </div>
        <span className="how-steady-streak">
          <Icon name="Flame" size={14} />
          {SAMPLE_STEADY_COPY.streak}
        </span>
      </div>
    </FlowScene>
  );
}

function PatternScene() {
  const parts = SAMPLE_PATTERN.parts.map((id) => ({
    id,
    label: GLUCOSE_DAY_PARTS.find((part) => part.id === id).label,
    high: id === SAMPLE_PATTERN.highPart,
  }));

  return (
    <FlowScene connector="one" icon="Lightbulb">
      <div className="how-card">
        <div className="how-card-header">
          <span>{SAMPLE_PATTERN.meta}</span>
          <span className="sample-badge">{HOW_COPY.sampleBadge}</span>
        </div>
        <p className="how-pattern-headline">
          {SAMPLE_PATTERN.lead} <mark>{SAMPLE_PATTERN.mark}</mark>{' '}
          {SAMPLE_PATTERN.tail}
        </p>
        <div className="how-pattern-parts">
          {parts.map((part) => (
            <span
              key={part.id}
              className={`how-pattern-bar${part.high ? ' how-pattern-bar-high' : ''}`}
            />
          ))}
          {parts.map((part) => (
            <span
              key={part.id}
              className={`how-pattern-label${part.high ? ' how-pattern-label-high' : ''}`}>
              {part.high
                ? `${part.label} · ${GLUCOSE_STATES.high.label}`
                : part.label}
            </span>
          ))}
        </div>
      </div>
    </FlowScene>
  );
}

const SCENES = [SourcesScene, SteadyScene, PatternScene];

export default function HowItWorks({ onGetStarted }) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState('forward');
  const lastStep = HOW_STEPS.length - 1;
  const isLast = step === lastStep;
  const nextRef = useRef(null);
  const getStartedRef = useRef(null);
  const focusAfter = useRef(null);

  // An arrow hides at its end of the stepper, so focus moves on from it
  useEffect(() => {
    focusAfter.current?.current?.focus();
    focusAfter.current = null;
  }, [step]);

  function show(to) {
    setDirection(to < step ? 'back' : 'forward');
    setStep(to);
  }

  function goWithArrow(to) {
    if (to === 0) focusAfter.current = nextRef;
    if (to === lastStep) focusAfter.current = getStartedRef;
    show(to);
  }

  const current = HOW_STEPS[step];
  const Scene = SCENES[step];

  return (
    <section
      className="how-it-works"
      aria-labelledby="how-heading"
      data-direction={direction}>
      <div className="how-intro">
        <h2 id="how-heading">
          {HOW_COPY.lead} <strong>{HOW_COPY.payoff}</strong>
        </h2>
      </div>

      <div className="how-step" aria-live="polite">
        {/* Keyed, so the text plays its entrance on every change */}
        <Fragment key={step}>
          <h3>
            <span className="wizard-step-marker wizard-step-marker-current">
              {step + 1}
            </span>
            {current.title}
          </h3>
          <p>{current.body}</p>
        </Fragment>
      </div>

      <div className="how-visual" aria-hidden="true">
        <Scene />
      </div>

      <div className="how-controls">
        <Tooltip>
          <Button
            variant="ghost"
            aria-label={HOW_COPY.back}
            data-hidden={step === 0 || undefined}
            onClick={() => goWithArrow(step - 1)}>
            <Icon name="ChevronLeft" size={20} />
          </Button>
        </Tooltip>
        <ol className="how-progress" aria-label={HOW_COPY.stepsLabel}>
          {HOW_STEPS.map((item, index) => (
            <li key={item.label}>
              <Tooltip>
                <button
                  type="button"
                  className="how-progress-step"
                  aria-current={index === step ? 'step' : undefined}
                  aria-label={item.label}
                  data-reached={index <= step || undefined}
                  onClick={() => show(index)}
                />
              </Tooltip>
            </li>
          ))}
        </ol>
        <Tooltip>
          <Button
            ref={nextRef}
            variant="ghost"
            aria-label={HOW_COPY.next}
            data-hidden={isLast || undefined}
            onClick={() => goWithArrow(step + 1)}>
            <Icon name="ChevronRight" size={20} />
          </Button>
        </Tooltip>
      </div>

      {isLast && (
        <Button ref={getStartedRef} variant="primary" onClick={onGetStarted}>
          {HOW_COPY.getStarted}
          <Icon name="ArrowRight" size={16} />
        </Button>
      )}
    </section>
  );
}
