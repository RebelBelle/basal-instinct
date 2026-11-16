import Icon from './Icon.jsx';

// Finished artwork for each empty state, keyed by name. Until an entry has an
// image, a soft placeholder with an icon holds its place at the same size.
const ILLUSTRATIONS = Object.freeze({
  'history-connect': { src: null, icon: 'Unlink' },
  'history-growing': { src: null, icon: 'Clock' },
  'history-unavailable': { src: null, icon: 'Moon' },
});

export default function EmptyStateIllustration({ name }) {
  const illustration = ILLUSTRATIONS[name];
  return illustration?.src ? (
    <img className="illustration" src={illustration.src} alt="" />
  ) : (
    <span
      className="illustration illustration-placeholder"
      data-illustration={name}
      aria-hidden="true">
      <Icon name={illustration?.icon ?? 'Star'} size={32} />
    </span>
  );
}
