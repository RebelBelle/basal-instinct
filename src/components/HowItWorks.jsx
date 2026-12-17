import { useState } from 'react';
import {
  GLUCOSE_DAY_PARTS,
  GLUCOSE_HISTORY,
  GLUCOSE_STATES,
} from '../config/glucose.js';
import Button from './Button.jsx';
import HeroSampleCard from './HeroSampleCard.jsx';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

const LONGEST_PERIOD = Math.max(...GLUCOSE_HISTORY.periods);
const SHORTEST_PERIOD = Math.min(...GLUCOSE_HISTORY.periods);

const HOW_COPY = Object.freeze({
  lead: 'Here’s how',
  payoff: 'it works.',
  subhead: 'From your sensor to a calmer read of your day, in three steps.',
  stepsLabel: 'Steps',
  back: 'Previous Step',
  next: 'Next',
  connect: 'Connect Dexcom',
  privacy:
    'Your sign-in is encrypted and stays on this computer. We keep no copy of your health data, and Nightscout access is read-only.',
});

const HOW_STEPS = Object.freeze([
  {
    label: 'Connect',
    title: 'Bring the readings you already have',
    body: 'Dexcom Share sends your live glucose. Add your Nightscout site to see insulin too.',
  },
  {
    label: 'See Right Now',
    title: 'See right now at a glance',
    body: 'Your reading, its trend and how fresh it is, all in one spot.',
  },
  {
    label: 'Spot Patterns',
    title: 'Spot what keeps repeating',
    body: `Look back up to ${LONGEST_PERIOD} days by morning, afternoon and evening, with why we think so.`,
  },
]);

const SOURCES = Object.freeze([
  { id: 'glucose', name: 'Dexcom Share', kind: 'Glucose' },
  { id: 'insulin', name: 'Nightscout', kind: 'Insulin' },
]);

// Made-up summary for the preview, not anyone's data.
const SAMPLE_PATTERN = Object.freeze({
  meta: `Last ${SHORTEST_PERIOD} days · Sample Data`,
  lead: 'You ran',
  mark: 'high after dinner',
  tail: `on 4 of ${SHORTEST_PERIOD} evenings.`,
  highPart: 'evening',
  parts: ['morning', 'afternoon', 'evening'],
});

const TILES = Object.freeze([
  [
    { id: 'glucose', icon: 'Droplet' },
    { id: 'trend', icon: 'ArrowRight' },
    { id: 'fresh', icon: 'Clock' },
  ],
  [
    { id: 'day', icon: 'Sun' },
    { id: 'meal', icon: 'Utensils' },
    { id: 'night', icon: 'Moon' },
  ],
]);

function Tiles({ tiles }) {
  return tiles.map((tile) => (
    <span key={tile.id} className={`how-tile how-tile-${tile.id}`}>
      <Icon name={tile.icon} size={34} />
    </span>
  ));
}

function SourcesScene() {
  return (
    <div className="how-scene how-scene-sources">
      <div className="how-sources">
        {SOURCES.map((source) => (
          <span key={source.id} className="how-source">
            <span className={`how-source-dot how-source-dot-${source.id}`} />
            <strong>{source.name}</strong>
            <span className="how-source-kind">{source.kind}</span>
          </span>
        ))}
      </div>
      <svg className="how-connector" viewBox="0 0 56 96">
        <path d="M0 24 C28 24 28 48 56 48 M0 72 C28 72 28 48 56 48" />
      </svg>
      <span className="how-tile how-tile-brand">
        <Icon name="Droplets" size={52} />
      </span>
    </div>
  );
}

function RightNowScene() {
  return (
    <div className="how-scene how-scene-now">
      <HeroSampleCard />
      <Tiles tiles={TILES[0]} />
    </div>
  );
}

function PatternScene() {
  const parts = SAMPLE_PATTERN.parts.map((id) => ({
    id,
    label: GLUCOSE_DAY_PARTS.find((part) => part.id === id).label,
    high: id === SAMPLE_PATTERN.highPart,
  }));

  return (
    <div className="how-scene how-scene-pattern">
      <div className="how-pattern">
        <span className="how-pattern-meta">{SAMPLE_PATTERN.meta}</span>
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
      <Tiles tiles={TILES[1]} />
    </div>
  );
}

const SCENES = [SourcesScene, RightNowScene, PatternScene];

export default function HowItWorks({ onConnect }) {
  const [step, setStep] = useState(0);
  const lastStep = HOW_STEPS.length - 1;
  const isLast = step === lastStep;
  const current = HOW_STEPS[step];
  const Scene = SCENES[step];

  return (
    <section className="how-it-works" aria-labelledby="how-heading">
      <div className="how-copy">
        <div>
          <h2 id="how-heading">
            {HOW_COPY.lead} <strong>{HOW_COPY.payoff}</strong>
          </h2>
          <p className="how-subhead">{HOW_COPY.subhead}</p>
        </div>

        <div className="how-step" aria-live="polite">
          <p className="eyebrow">
            Step {step + 1} of {HOW_STEPS.length}
          </p>
          <h3>{current.title}</h3>
          <p>{current.body}</p>
        </div>

        <div className="how-controls">
          <ol className="how-progress" aria-label={HOW_COPY.stepsLabel}>
            {HOW_STEPS.map((item, index) => (
              <li key={item.label}>
                <Tooltip>
                  <button
                    type="button"
                    className="how-progress-step"
                    aria-current={index === step ? 'step' : undefined}
                    aria-label={`Step ${index + 1}: ${item.label}`}
                    data-reached={index <= step || undefined}
                    onClick={() => setStep(index)}
                  />
                </Tooltip>
              </li>
            ))}
          </ol>
          <Tooltip>
            <Button
              variant="secondary"
              className="how-back"
              aria-label={HOW_COPY.back}
              disabled={step === 0}
              onClick={() => setStep(step - 1)}>
              <Icon name="ChevronLeft" size={18} />
            </Button>
          </Tooltip>
          {/* One button, so focus stays put when Next becomes Connect Dexcom */}
          <Button
            variant="secondary"
            onClick={isLast ? onConnect : () => setStep(step + 1)}>
            {isLast ? HOW_COPY.connect : HOW_COPY.next}
            <Icon name="ArrowRight" size={16} />
          </Button>
        </div>
      </div>

      <div className="how-visual" aria-hidden="true">
        <Scene />
      </div>

      <p className="how-privacy">
        <span className="icon-how-privacy" aria-hidden="true">
          <Icon name="Lock" size={14} />
        </span>
        {HOW_COPY.privacy}
      </p>
    </section>
  );
}
