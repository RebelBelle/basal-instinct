import {
  sizeValue,
  variantValue,
} from '../design-system/contracts/components.js';

export default function Button({
  variant,
  size,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const classNames = [
    'button',
    variantValue('Button', variant),
    sizeValue('Button', size),
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button className={classNames} type={type} {...props}>
      {children}
    </button>
  );
}
