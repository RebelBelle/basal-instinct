import { useState } from 'react';
import Card, { CardHeader } from '../../components/Card.jsx';
import CardEmptyState from '../../components/CardEmptyState.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Card';
export const description =
  'A surface container for grouping related content, used to hold populated states as well as loading, empty, or error views.';
export const usage = `import Card, { CardHeader } from './components/Card.jsx';

<Card as="article" aria-labelledby="context-heading">
  <CardHeader id="context-heading" icon="ChartSpline" title="Daily Context" />
  {children}
</Card>`;

const STATES = {
  populated: {
    label: 'Populated',
    message: 'A flexible surface for grouping related content.',
  },
  loading: { label: 'Loading', message: 'Loading card content…' },
  empty: { label: 'Empty', message: 'No readings yet' },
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
          ) : state === 'empty' ? (
            <CardEmptyState
              name="history-growing"
              title={current.message}
              body="It will appear here as your sensor sends readings."
              action={{ label: 'Add Pump' }}
            />
          ) : (
            <p className="card-demo-copy">{current.message}</p>
          )}
        </div>
      </Card>
      <span className="visually-hidden" role="status">
        {state === 'empty' ? '' : current.message}
      </span>
    </div>
  );
}
