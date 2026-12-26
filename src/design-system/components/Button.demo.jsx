import { ArrowRight, ChevronRight, Upload } from 'lucide-react';
import Button from '../../components/Button.jsx';
import Tooltip from '../../components/Tooltip.jsx';

export const name = 'Button';
export const description =
  'Interactive controls that trigger actions with text, icons, or both.';
export const usage = `import Button from './components/Button.jsx';

<Button variant="primary" size="sm" onClick={save}>
  Save
</Button>`;

export default function ButtonDemo() {
  return (
    <div className="demo-row">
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
      <Tooltip>
        <Button variant="ghost" aria-label="Next">
          <ChevronRight aria-hidden="true" size={20} />
        </Button>
      </Tooltip>
    </div>
  );
}
