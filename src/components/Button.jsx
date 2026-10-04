import { variantValue } from '../design-system/contracts/components.js';

export default function Button({
  variant,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const classNames = ['button', variantValue('Button', variant), className]
    .filter(Boolean)
    .join(' ');

  return (
    <button className={classNames} type={type} {...props}>
      {children}
    </button>
  );
}
