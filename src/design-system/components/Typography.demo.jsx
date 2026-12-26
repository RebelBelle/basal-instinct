const TYPEFACES = Object.freeze([
  {
    name: 'Outfit',
    role: 'Headings',
    token: '--font-family-heading',
    face: 'heading',
  },
  {
    name: 'Figtree',
    role: 'Body text and controls',
    token: '--font-family-body',
    face: 'body',
  },
  {
    name: 'Inter',
    role: 'Logo wordmark',
    token: '--font-family-brand',
    face: 'brand',
  },
]);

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
    tokens: '--font-size-md · --font-weight-bold',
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
    id: 'fine-print',
    label: 'Fine Print',
    tokens: '--font-size-sm · --font-weight-base',
    sample: <p className="typography-demo-compact">Units and tight labels</p>,
  },
  {
    id: 'supporting-text',
    label: 'Supporting Text',
    tokens: '--font-size-md · --muted',
    sample: (
      <p className="typography-demo-supporting">
        Descriptions, field labels, and switches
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
  'Type styles and sizes that establish hierarchy and keep text readable across the app.';

export default function TypographyDemo() {
  return (
    <div className="demo-groups">
      <section className="demo-group" aria-labelledby="typefaces">
        <h3 id="typefaces">Typefaces</h3>
        <ul className="reference-grid reference-grid-typefaces">
          {TYPEFACES.map(({ name, role, token, face }) => (
            <li className="reference-grid-item" key={name}>
              <span
                aria-hidden="true"
                className={`typography-demo-face typography-demo-face-${face}`}>
                Aa
              </span>
              <a href={`https://fonts.google.com/specimen/${name}`}>{name}</a>
              <span className="typography-demo-supporting">{role}</span>
              <code>{token}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="demo-group" aria-labelledby="type-styles">
        <h3 id="type-styles">Styles</h3>
        <div className="demo-stack">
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
      </section>
    </div>
  );
}
