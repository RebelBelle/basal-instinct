import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx';

export default function Dropdown({ className = '', options, trigger, triggerLabel, triggerClassName = '' }) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)
  const classNames = ['dropdown-menu', className].filter(Boolean).join(' ');

  useEffect(() => {
    if (!isOpen) return undefined
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  return (
    <div className="dropdown-container" ref={containerRef}>
      <button
        type="button"
        className={['dropdown-trigger', triggerClassName].filter(Boolean).join(' ')}
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        {trigger}
      </button>
      {isOpen && (
        <div className={classNames} role="menu">
          {options.map(({ id, icon, label, onClick, active }) => (
            <button
              className={['dropdown-item', active && 'active'].filter(Boolean).join(' ')}
              key={id}
              onClick={() => { onClick(); setIsOpen(false) }}
              role="menuitemradio"
              aria-checked={active ?? undefined}
              type="button"
            >
              {icon && <Icon aria-hidden="true" name={icon} />}
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}