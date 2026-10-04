import { useId } from 'react';
import { variantValue } from '../design-system/contracts/components.js';

export default function Input({
  children,
  className = '',
  error,
  hint,
  id,
  label,
  variant,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...props
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const supportingId = `${controlId}-supporting`;
  const supportingText = error || hint;
  const inputType = variantValue('Input', variant);
  const controlClassName = `input-control input-${inputType}`;
  const fieldClassName = ['input-field', className].filter(Boolean).join(' ');
  const controlProps = {
    ...props,
    id: controlId,
    'aria-describedby':
      [describedBy, supportingText ? supportingId : undefined]
        .filter(Boolean)
        .join(' ') || undefined,
    'aria-invalid': error ? true : invalid,
  };

  return (
    <div className={fieldClassName}>
      <label htmlFor={controlId}>{label}</label>
      {inputType === 'select' ? (
        <select className={controlClassName} {...controlProps}>
          {children}
        </select>
      ) : (
        <input
          className={controlClassName}
          type={inputType}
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
