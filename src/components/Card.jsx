import Icon from './Icon.jsx';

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

// The optional header every card shares: an icon chip and title on the left,
// and anything passed as children (a switch, a badge, a timestamp) on the
// right. `level` keeps the page's heading order; the look stays the same.
export function CardHeader({ title, icon, id, level = 'h2', children }) {
  const Heading = level;

  return (
    <header className="card-header">
      <Heading className="card-title" id={id}>
        {icon && (
          <span className="icon-card-title" aria-hidden="true">
            <Icon name={icon} size={16} />
          </span>
        )}
        {title}
      </Heading>
      {children && <div className="card-header-end">{children}</div>}
    </header>
  );
}

Card.Header = CardHeader;
