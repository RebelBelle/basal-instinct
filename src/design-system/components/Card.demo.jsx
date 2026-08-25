import Card from '../../components/Card.jsx'

export const name = 'Card'
export const description = 'Groups related content on the app’s shared raised surface and can render as the semantic HTML element the content requires.'

export default function CardDemo() {
  return (
    <div className="card-demo-grid">
      <Card>
        <p className="card-demo-label">Default</p>
        <h4>Daily context</h4>
        <p className="card-demo-copy">A flexible surface for grouping related content.</p>
      </Card>

      <Card as="article" aria-labelledby="semantic-card-heading">
        <p className="card-demo-label">Semantic element</p>
        <h4 id="semantic-card-heading">A calm afternoon</h4>
        <p className="card-demo-copy">The Card can render as another HTML element while retaining its visual treatment.</p>
      </Card>
    </div>
  )
}
