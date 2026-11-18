import { useId, useState } from 'react';
import Icon from './Icon.jsx';
import InfoTip from './InfoTip.jsx';
import Tooltip from './Tooltip.jsx';
import { variantValue } from '../design-system/contracts/components.js';

// What the show/hide toggle names, kept short: the field label already says
// whose password or token it is.
const MASKED_NOUN = { password: 'Password', secret: 'Token' };

export default function Input({
  children,
  className = '',
  error,
  hint,
  icon,
  id,
  label,
  tip,
  variant,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...props
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const supportingId = `${controlId}-supporting`;
  const tipId = `${controlId}-tip`;
  const supportingText = error || hint;
  const inputType = variantValue('Input', variant);
  // Password and secret fields get a show/hide toggle
  const masked = inputType === 'password' || inputType === 'secret';
  const [revealed, setRevealed] = useState(false);
  const controlClassName = `input-control input-${inputType}`;
  const fieldClassName = ['input-field', className].filter(Boolean).join(' ');
  const controlProps = {
    ...props,
    id: controlId,
    'aria-describedby':
      [
        describedBy,
        tip ? tipId : undefined,
        supportingText ? supportingId : undefined,
      ]
        .filter(Boolean)
        .join(' ') || undefined,
    'aria-invalid': error ? true : invalid,
  };

  return (
    <div className={fieldClassName}>
      <div className="input-label-row">
        <label htmlFor={controlId}>
          {label}
          {/* Screen readers get "required" from the control itself. */}
          {props.required && (
            <span className="input-required" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {tip && (
          <InfoTip id={tipId} label={`${label} Help`}>
            {tip}
          </InfoTip>
        )}
      </div>
      {inputType === 'select' ? (
        <select className={controlClassName} {...controlProps}>
          {children}
        </select>
      ) : (
        <div
          className="input-control-wrap"
          data-icon={icon ? 'true' : undefined}
          data-toggle={masked ? 'true' : undefined}>
          {icon && (
            <span className="icon-input" aria-hidden="true">
              <Icon name={icon} size={16} />
            </span>
          )}
          <input
            className={controlClassName}
            data-revealed={revealed ? 'true' : undefined}
            type={
              inputType === 'secret' || (masked && revealed)
                ? 'text'
                : inputType
            }
            {...(inputType === 'secret' && {
              autoCapitalize: 'off',
              autoComplete: 'off',
              spellCheck: false,
            })}
            {...controlProps}
          />
          {masked && (
            <Tooltip align="end">
              <button
                type="button"
                className="input-toggle"
                aria-controls={controlId}
                aria-label={`${revealed ? 'Hide' : 'Show'} ${MASKED_NOUN[inputType]}`}
                disabled={props.disabled}
                onClick={() => setRevealed((current) => !current)}>
                <Icon name={revealed ? 'EyeOff' : 'Eye'} size={16} />
              </button>
            </Tooltip>
          )}
        </div>
      )}
      <p
        className="input-supporting"
        data-error={error ? 'true' : undefined}
        id={supportingId}
        role="status">
        {supportingText}
      </p>
    </div>
  );
}
