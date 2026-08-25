const TYPE_SPECIMENS = Object.freeze([
  {
    id: 'heading-1',
    label: 'Heading 1',
    tokens: '--font-size-2xl · --font-weight-bold',
    sample: <h1>Glucose at a glance</h1>,
  },
  {
    id: 'heading-2',
    label: 'Heading 2',
    tokens: '--font-size-xl · --font-weight-bold',
    sample: <h2>A steadier afternoon</h2>,
  },
  {
    id: 'heading-3',
    label: 'Heading 3',
    tokens: '--font-size-lg · --font-weight-bold',
    sample: <h3>Daily context</h3>,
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
    tokens: '--font-size-root · --font-weight-base',
    sample: <p>Patterns become easier to understand when the day is presented with calm, meaningful context.</p>,
  },
  {
    id: 'interface-text',
    label: 'Interface text',
    tokens: '--font-size-base · --font-weight-base',
    sample: <p className="typography-demo-interface">Current glucose and daily summaries</p>,
  },
  {
    id: 'supporting-text',
    label: 'Supporting text',
    tokens: '--font-size-sm · --muted',
    sample: <p className="typography-demo-supporting">Supporting detail, labels, and metadata</p>,
  },
  {
    id: 'strong',
    label: 'Strong emphasis',
    tokens: '--font-weight-bold',
    sample: <strong className="typography-demo-strong">Important measured information</strong>,
  },
])

export const name = 'Typography'
export const section = 'foundations'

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
  )
}
