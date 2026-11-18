import { useEffect, useState } from 'react';
import HeroSampleCard from './HeroSampleCard.jsx';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

const HERO_SCENES = Object.freeze([
  {
    id: 'out-and-about',
    src: '/assets/xtina-out-and-about.webp',
    alt: 'Xtina wearing a continuous glucose monitor and carrying a water bottle',
  },
  {
    id: 'slow-morning',
    src: '/assets/xtina-slow-morning.webp',
    alt: 'Xtina relaxing in a chair with coffee, wearing a continuous glucose monitor and insulin pump',
  },
  {
    id: 'puppy-pause',
    src: '/assets/xtina-puppy-pause.webp',
    alt: 'Xtina holding a small dog while wearing a continuous glucose monitor and insulin pump',
  },
  {
    id: 'bandana-ready',
    src: '/assets/xtina-bandana-ready.webp',
    alt: 'Xtina tying a blue bandana around her dog’s neck while wearing a continuous glucose monitor and insulin pump',
  },
  {
    id: 'stretch-buddy',
    src: '/assets/xtina-stretch-buddy.webp',
    alt: 'Xtina doing a seated side stretch beside her stretching dog, wearing a continuous glucose monitor and insulin pump',
  },
]);

const EMPTY_STATE_SCENE_DURATION_MS = 4000;

const CAROUSEL_COPY = Object.freeze({
  label: 'Scenes Featuring Xtina',
  pause: 'Pause Scenes',
  play: 'Play Scenes',
});

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// New scenes automatically reuse the alternating motion variants.
function getHeroMotion(index) {
  return index % 2 === 0 ? 'left' : 'right';
}

export default function HeroVisual() {
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    if (!playing) return undefined;

    const sceneTimer = window.setInterval(() => {
      setActiveSceneIndex(
        (currentIndex) => (currentIndex + 1) % HERO_SCENES.length,
      );
    }, EMPTY_STATE_SCENE_DURATION_MS);

    return () => window.clearInterval(sceneTimer);
  }, [playing]);

  return (
    <div
      className="hero-visual hero-visual-carousel"
      role="group"
      aria-roledescription="carousel"
      aria-label={CAROUSEL_COPY.label}>
      <Tooltip align="end">
        <button
          type="button"
          className="carousel-toggle"
          aria-label={playing ? CAROUSEL_COPY.pause : CAROUSEL_COPY.play}
          onClick={() => setPlaying((current) => !current)}>
          <Icon
            aria-hidden="true"
            fill="currentColor"
            name={playing ? 'Pause' : 'Play'}
            size={14}
          />
        </button>
      </Tooltip>
      <div
        className="hero-carousel-stage"
        data-motion={getHeroMotion(activeSceneIndex)}>
        {HERO_SCENES.map((scene, index) => (
          <img
            key={scene.id}
            data-motion={getHeroMotion(index)}
            className={`hero-carousel-image${index === activeSceneIndex ? ' active' : ''}`}
            src={scene.src}
            alt={scene.alt}
            aria-hidden={index !== activeSceneIndex}
          />
        ))}
        <span className="hero-reading-badge v1" aria-hidden="true">
          5.8 <small className="metric-unit">mmol/L</small>
        </span>
        <span className="hero-reading-badge v2" aria-hidden="true">
          7.1 <small className="metric-unit">mmol/L</small>
        </span>
        <HeroSampleCard />
      </div>
    </div>
  );
}
