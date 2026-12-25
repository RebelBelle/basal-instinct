import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { ConfettiBurst } from '../../components/SteadyDays.jsx';
import tokens from '../../styles/_tokens.scss?raw';

export const name = 'Motion';
export const section = 'foundations';
export const description =
  'A shared movement language: subtle transitions that show what changed, keep you oriented, and make the screens feel like one product.';
export const accessibility =
  'With Reduce Motion on in your device settings, entrances appear at once and loops stay still.';

// Names and values come from _tokens.scss, so this page follows it
const TIMINGS = [...tokens.matchAll(/^\s*(--motion-[\w-]+):\s*([^;]+);/gm)].map(
  ([, token, value]) => `${token} · ${value}`,
);

const MOTIONS = Object.freeze([
  {
    name: 'Page Entrance',
    use: 'A new view settles in.',
    preview: (playing) => (
      <span
        className={`motion-demo-tile${playing ? ' view-enter' : ''}`.trim()}
      />
    ),
  },
  {
    name: 'Loading Shimmer',
    use: 'Data is on its way.',
    preview: () => <span className="motion-demo-tile skeleton" />,
  },
  {
    name: 'Floating Tile',
    use: 'Draws the eye on How It Works.',
    preview: () => <span className="motion-demo-tile motion-demo-float" />,
  },
  {
    name: 'Celebration',
    use: 'A steady day earns confetti.',
    preview: (playing) => (
      <span data-status="steady" style={{ '--day-index': 0 }}>
        <span className="steady-marker">
          {playing && <ConfettiBurst />}
          <Icon name="Check" size={14} strokeWidth={3} />
        </span>
      </span>
    ),
  },
]);

// Plays on hover, keyboard focus or tap; each play remounts the preview
function MotionTile({ name, use, preview }) {
  const [run, setRun] = useState(0);
  const play = () => setRun((count) => count + 1);
  const stop = () => setRun(0);

  return (
    <li className="reference-grid-item">
      <button
        type="button"
        className="motion-demo-button"
        data-playing={run > 0 || undefined}
        onClick={play}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') play();
        }}
        onPointerLeave={stop}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) play();
        }}
        onBlur={stop}>
        <span aria-hidden="true" className="motion-demo-stage" key={run}>
          {preview(run > 0)}
        </span>
        <strong>{name}</strong>
        <span className="motion-demo-use">{use}</span>
      </button>
    </li>
  );
}

export default function MotionDemo() {
  return (
    <div className="demo-groups">
      <section className="demo-group" aria-labelledby="motion-moments">
        <h3 id="motion-moments">Moments</h3>
        <p className="motion-demo-use">Hover or tap a tile to play it.</p>
        <ul className="reference-grid reference-grid-motion">
          {MOTIONS.map((motion) => (
            <MotionTile key={motion.name} {...motion} />
          ))}
        </ul>
      </section>
      <section className="demo-group" aria-labelledby="motion-timings">
        <h3 id="motion-timings">Timings</h3>
        <ul>
          {TIMINGS.map((timing) => (
            <li key={timing}>
              <code>{timing}</code>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
