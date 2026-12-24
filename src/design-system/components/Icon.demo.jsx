import Icon from '../../components/Icon.jsx';
import { APP_ICON_NAMES } from '../../components/iconRegistry.js';

export const name = 'Icon';
export const description =
  'Approved Lucide icons, rendered by name with consistent size and color.';

export default function IconDemo() {
  return (
    <ul className="reference-grid reference-grid-icons">
      {APP_ICON_NAMES.map((iconName) => (
        <li className="reference-grid-item" key={iconName}>
          <Icon aria-hidden="true" name={iconName} size={24} />
          <span>{iconName}</span>
        </li>
      ))}
    </ul>
  );
}
