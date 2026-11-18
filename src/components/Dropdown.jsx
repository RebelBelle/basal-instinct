import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';
import {
  contracts,
  dropdownState,
} from '../design-system/contracts/components.js';

function OptionButton({ option, onActivate, className, children, ...props }) {
  const { onClick, active, disabled } = option;
  return (
    <button
      className={[className, active && 'active'].filter(Boolean).join(' ')}
      disabled={disabled}
      onClick={() => {
        onActivate();
        onClick?.();
      }}
      role={typeof active === 'boolean' ? 'menuitemradio' : 'menuitem'}
      aria-checked={typeof active === 'boolean' ? active : undefined}
      type="button"
      {...props}>
      {children}
    </button>
  );
}

// Static content with an optional icon action, grouped so the action is
// announced with its context.
function ContentRow({ option, onActivate }) {
  const contentId = useId();
  const { action } = option;
  return (
    <div
      className="dropdown-content"
      role={option.label ? 'group' : 'none'}
      aria-label={option.label}>
      <div className="dropdown-content-body" id={contentId}>
        {option.content}
      </div>
      {action && (
        <Tooltip align="end">
          <OptionButton
            option={action}
            onActivate={onActivate}
            className="dropdown-content-action"
            aria-label={action.label}
            aria-describedby={contentId}>
            <Icon aria-hidden="true" name={action.icon} />
          </OptionButton>
        </Tooltip>
      )}
    </div>
  );
}

// A trigger with an aria-label shows only an icon or initial, so a tooltip
// names it. A text trigger needs none.
function TriggerTooltip({ label, children }) {
  if (!label) return children;
  return (
    <Tooltip align="end" side="bottom">
      {children}
    </Tooltip>
  );
}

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

  function close() {
    setIsOpen(false);
    triggerRef.current?.focus();
  }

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
      <TriggerTooltip label={triggerLabel}>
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
      </TriggerTooltip>
      {open && (
        <div
          className={classNames}
          id={menuId}
          ref={menuRef}
          role={hasOptions ? 'menu' : undefined}
          aria-label={hasOptions ? triggerLabel : undefined}>
          {hasOptions ? (
            options.map((option) => {
              if (option.type === 'separator')
                return (
                  <div
                    className="dropdown-separator"
                    key={option.id}
                    role="separator"
                  />
                );
              if (option.type === 'content')
                return (
                  <ContentRow
                    key={option.id}
                    option={option}
                    onActivate={close}
                  />
                );
              return (
                <OptionButton
                  key={option.id}
                  option={option}
                  onActivate={close}
                  className="dropdown-item">
                  {option.icon && (
                    <Icon aria-hidden="true" name={option.icon} />
                  )}
                  {option.label}
                </OptionButton>
              );
            })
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
