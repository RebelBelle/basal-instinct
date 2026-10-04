import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import {
  contracts,
  dropdownState,
} from '../design-system/contracts/components.js';

export default function Dropdown({
  className = '',
  options = [],
  trigger,
  triggerLabel,
  triggerClassName = '',
  state,
  defaultOpen = contracts.Dropdown.defaultOpen,
  emptyMessage = 'No options available',
  errorMessage = 'Options could not be loaded',
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const currentState = dropdownState(state);
  const disabled = currentState === 'disabled';
  const open = isOpen && !disabled;
  const hasOptions = currentState === 'default' && options.length > 0;
  const classNames = ['dropdown-menu', className].filter(Boolean).join(' ');

  useEffect(() => {
    if (!open) return undefined;
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () =>
      document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  function handleKeyDown(event) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key === 'Tab') {
      setIsOpen(false);
      return;
    }
    if (
      !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) ||
      !hasOptions ||
      disabled
    )
      return;
    event.preventDefault();
    setIsOpen(true);
    requestAnimationFrame(() => {
      const items = [
        ...(menuRef.current?.querySelectorAll('button:not(:disabled)') ?? []),
      ];
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : event.key === 'ArrowDown'
              ? (index + 1) % items.length
              : index < 0
                ? items.length - 1
                : (index - 1 + items.length) % items.length;
      items[next].focus();
    });
  }

  return (
    <div
      className="dropdown-container"
      ref={containerRef}
      onKeyDown={handleKeyDown}>
      <button
        type="button"
        ref={triggerRef}
        className={['dropdown-trigger', triggerClassName]
          .filter(Boolean)
          .join(' ')}
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => setIsOpen((current) => !current)}>
        {trigger}
      </button>
      {open && (
        <div
          className={classNames}
          id={menuId}
          ref={menuRef}
          role={hasOptions ? 'menu' : undefined}
          aria-label={hasOptions ? triggerLabel : undefined}>
          {hasOptions ? (
            options.map(
              ({
                id,
                icon,
                label,
                onClick,
                active,
                disabled: optionDisabled,
              }) => (
                <button
                  className={['dropdown-item', active && 'active']
                    .filter(Boolean)
                    .join(' ')}
                  key={id}
                  disabled={optionDisabled}
                  onClick={() => {
                    onClick?.();
                    setIsOpen(false);
                    triggerRef.current?.focus();
                  }}
                  role={
                    typeof active === 'boolean' ? 'menuitemradio' : 'menuitem'
                  }
                  aria-checked={
                    typeof active === 'boolean' ? active : undefined
                  }
                  type="button">
                  {icon && <Icon aria-hidden="true" name={icon} />}
                  {label}
                </button>
              ),
            )
          ) : (
            <div
              className="dropdown-message"
              data-state={currentState}
              role="status">
              {currentState === 'loading' ? (
                <>
                  <span className="visually-hidden">Loading options…</span>
                  <span className="dropdown-skeleton" aria-hidden="true">
                    <span className="skeleton" />
                    <span className="skeleton" />
                  </span>
                </>
              ) : currentState === 'error' ? (
                errorMessage
              ) : (
                emptyMessage
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
