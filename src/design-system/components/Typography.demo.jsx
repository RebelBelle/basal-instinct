const TYPE_SPECIMENS = Object.freeze([
  {
    id: 'heading-1',
    label: 'Heading 1',
    tokens: '--font-size-xl · --font-weight-light',
    sample: <h1>Glucose at a Glance</h1>,
  },
  {
    id: 'heading-2',
    label: 'Heading 2',
    tokens: '--font-size-xl · --font-weight-bold',
    sample: <h2>A Steadier Afternoon</h2>,
  },
  {
    id: 'heading-3',
    label: 'Heading 3',
    tokens: '--font-size-lg · --font-weight-bold',
    sample: <h3>Daily Context</h3>,
  },
  {
    id: 'eyebrow',
    label: 'Eyebrow',
    tokens: '--font-size-sm · --font-weight-bold',
    sample: <p className="eyebrow">Updated two minutes ago</p>,
  },
  {
    id: 'paragraph',
    label: 'Paragraph',
    tokens: '--font-size-base · --font-weight-base',
    sample: (
      <p>
        Patterns become easier to understand when the day is presented with
        calm, meaningful context.
      </p>
    ),
  },
  {
    id: 'compact-text',
    label: 'Compact Text',
    tokens: '--font-size-md · --font-weight-base',
    sample: (
      <p className="typography-demo-compact">Navigation and dense lists</p>
    ),
  },
  {
    id: 'supporting-text',
    label: 'Supporting Text',
    tokens: '--font-size-sm · --muted',
    sample: (
      <p className="typography-demo-supporting">
        Supporting detail, labels, and metadata
      </p>
    ),
  },
  {
    id: 'strong',
    label: 'Strong Emphasis',
    tokens: '--font-weight-bold',
    sample: (
      <strong className="typography-demo-strong">
        Important measured information
      </strong>
    ),
  },
]);

export const name = 'Typography';
export const section = 'foundations';
export const description =
  'One type ratio and two typefaces: Outfit for headings, Figtree for everything else.';

export default function TypographyDemo() {
  return (
    <div className="typography-demo-list">
      {TYPE_SPECIMENS.map((specimen) => (
        <div className="typography-demo-row" key={specimen.id}>
          <div className="typography-demo-meta">
            <strong>{specimen.label}</strong>
            <code>{specimen.tokens}</code>
          </div>
          <div className="typography-demo-sample">{specimen.sample}</div>
        </div>
      ))}
    </div>
  );
}
