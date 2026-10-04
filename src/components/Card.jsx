export default function Card({
  as: Element = 'div',
  className = '',
  children,
  ...props
}) {
  const classNames = ['card', className].filter(Boolean).join(' ');

  return (
    <Element className={classNames} {...props}>
      {children}
    </Element>
  );
}
