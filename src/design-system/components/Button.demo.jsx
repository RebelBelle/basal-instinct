import { ArrowRight, Upload } from 'lucide-react';
import Button from '../../components/Button.jsx';

export const name = 'Button';
export const description =
  'Triggers primary, secondary or text actions, in the default or sm size, while preserving native button attributes and a safe button-type default.';

export default function ButtonDemo() {
  return (
    <div className="button-demo-grid">
      <Button variant="primary">
        Primary <ArrowRight aria-hidden="true" size={16} />
      </Button>
      <Button variant="secondary">
        <Upload aria-hidden="true" size={16} /> Secondary
      </Button>
      <Button variant="primary" size="sm">
        Primary Small
      </Button>
      <Button variant="secondary" size="sm">
        Secondary Small
      </Button>
      <Button variant="text" size="sm">
        Text Small
      </Button>
    </div>
  );
}
