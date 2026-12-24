import { useState } from 'react';
import Button from '../../components/Button.jsx';
import SteadyDays from '../../components/SteadyDays.jsx';
import tokens from '../../styles/_tokens.scss?raw';

export const name = 'Motion';
export const section = 'foundations';
export const description =
  'Movement that confirms an action or marks a win. It stops or simplifies when reduced motion is preferred.';

// Names and values come from _tokens.scss, so this page follows it
const TIMINGS = [...tokens.matchAll(/^\s*(--motion-[\w-]+):\s*([^;]+);/gm)].map(
  ([, token, value]) => `${token} · ${value}`,
);

const day = (offset) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - offset);
  return date;
};

// A perfect week, which brings out the full celebration
const WEEK = {
  days: [7, 6, 5, 4, 3, 2, 1].map((offset) => ({
    date: day(offset),
    inRange: 0.85,
    status: 'steady',
  })),
  steadyCount: 7,
  judgedCount: 7,
  streak: 7,
};

export default function MotionDemo() {
  const [run, setRun] = useState(0);

  return (
    <div className="demo-groups">
      <section className="demo-group" aria-labelledby="motion-moments">
        <h3 id="motion-moments">Moments</h3>
        <ul className="reference-grid reference-grid-motion">
          <li className="reference-grid-item" key={`enter-${run}`}>
            <span aria-hidden="true" className="motion-demo-tile view-enter" />
            <span>Page Entrance</span>
          </li>
          <li className="reference-grid-item">
            <span aria-hidden="true" className="motion-demo-tile skeleton" />
            <span>Loading Shimmer</span>
          </li>
          <li className="reference-grid-item">
            <span
              aria-hidden="true"
              className="motion-demo-tile motion-demo-float"
            />
            <span>Floating Tile</span>
          </li>
        </ul>
        <Button variant="secondary" size="sm" onClick={() => setRun(run + 1)}>
          Replay Motion
        </Button>
      </section>
      <section className="demo-group" aria-labelledby="motion-celebration">
        <h3 id="motion-celebration">Celebration</h3>
        <SteadyDays key={run} steadyDays={WEEK} />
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
