import { ArrowRight, Upload } from 'lucide-react'
import Button from '../../components/Button.jsx'

export const name = 'Button'

export default function ButtonDemo() {
  return (
    <div className="button-demo-grid">
      <Button variant="primary">
        Primary <ArrowRight aria-hidden="true" size={16} />
      </Button>
      <Button variant="secondary">
        <Upload aria-hidden="true" size={16} /> Secondary
      </Button>
    </div>
  )
}
