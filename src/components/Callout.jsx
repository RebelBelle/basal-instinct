import Icon from './Icon.jsx';

// A static note set apart from the text around it. Not for errors or news
// that must be announced as it arrives.
export default function Callout({ title, icon = 'Info', children }) {
  return (
    <p className="callout" role="note">
      <Icon aria-hidden="true" name={icon} size={16} />
      <span>
        <strong>{title}:</strong> {children}
      </span>
    </p>
  );
}
