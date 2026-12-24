import { useState } from 'react';
import Card, { CardHeader } from '../../components/Card.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Card';
export const description =
  'A shared surface for related content, with loading, empty, and error states.';

const STATES = {
  populated: {
    label: 'Populated',
    message: 'A flexible surface for grouping related content.',
  },
  loading: { label: 'Loading', message: 'Loading card content…' },
  empty: { label: 'Empty', message: 'No content to display yet.' },
  error: {
    label: 'Error',
    message: 'Content could not be loaded. Please try again.',
  },
};

export default function CardDemo() {
  const [state, setState] = useState('populated');
  const current = STATES[state];
  const isLoading = state === 'loading';

  return (
    <div className="demo-stack">
      <Input
        label="Card State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <Card as="article" aria-labelledby="card-demo-heading" data-state={state}>
        <CardHeader
          id="card-demo-heading"
          level="h3"
          icon="ChartSpline"
          title="Daily Context"
        />
        <div className="card-demo-body" aria-busy={isLoading}>
          {isLoading ? (
            <div className="card-demo-skeleton" aria-hidden="true">
              <span className="skeleton" />
              <span className="skeleton" />
            </div>
          ) : (
            <p className="card-demo-copy">{current.message}</p>
          )}
        </div>
      </Card>
      <span className="visually-hidden" role="status">
        {current.message}
      </span>
    </div>
  );
}
