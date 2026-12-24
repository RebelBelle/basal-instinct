import Button from './Button.jsx';
import EmptyStateIllustration from './EmptyStateIllustration.jsx';

// What a card shows when it has nothing honest to display yet
export default function CardEmptyState({ name, title, body, action }) {
  return (
    <div className="card-empty-state empty-state" role="status">
      <EmptyStateIllustration name={name} />
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-body">{body}</p>
      {action && (
        <Button variant="secondary" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
