import Icon from './Icon.jsx'

const ALIGNMENTS = Object.freeze({
  left: 'dropdown-left',
  right: 'dropdown-right',
})

export default function Dropdown({ align = 'right', className = '', options }) {
  const classNames = ['dropdown-menu', ALIGNMENTS[align], className].filter(Boolean).join(' ')

  return (
    <div className={classNames} role="menu">
      {options.map(({ id, icon, label, onClick }) => (
        <button className="dropdown-item" key={id} onClick={onClick} role="menuitem" type="button">
          <Icon aria-hidden="true" name={icon} />
          {label}
        </button>
      ))}
    </div>
  )
}
