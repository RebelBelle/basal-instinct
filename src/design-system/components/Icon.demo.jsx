import Icon from '../../components/Icon.jsx'
import { APP_ICON_NAMES } from '../../components/iconRegistry.js'

export const name = 'Icon'

export default function IconDemo() {
  return (
    <ul className="icon-demo-grid">
      {APP_ICON_NAMES.map((iconName) => (
        <li key={iconName}>
          <Icon aria-hidden="true" name={iconName} size={24} />
          <span>{iconName}</span>
        </li>
      ))}
    </ul>
  )
}
