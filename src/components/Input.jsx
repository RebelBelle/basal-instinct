import { useId } from 'react';
import InfoTip from './InfoTip.jsx';
import { variantValue } from '../design-system/contracts/components.js';

export default function Input({
  children,
  className = '',
  error,
  hint,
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
        <input
          className={controlClassName}
          type={inputType === 'secret' ? 'text' : inputType}
          {...(inputType === 'secret' && {
            autoCapitalize: 'off',
            autoComplete: 'off',
            spellCheck: false,
          })}
          {...controlProps}
        />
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
