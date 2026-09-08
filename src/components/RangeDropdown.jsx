import Icon from './Icon.jsx';

export default function Dropdown({ className = '', options }) {
  const classNames = ['dropdown-menu', className].filter(Boolean).join(' ');

  return (
    <div className={classNames} role="menu">
      {options.map(({ id, icon, label, onClick }) => (
        <button
          className="dropdown-item"
          key={id}
          onClick={onClick}
          role="menuitem"
          type="button"
        >
          <Icon aria-hidden="true" name={icon} />
          {label}
        </button>
      ))}
    </div>
  );
}
