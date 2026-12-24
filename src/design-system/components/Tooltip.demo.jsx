import { Settings } from 'lucide-react';
import Button from '../../components/Button.jsx';
import InfoTip from '../../components/InfoTip.jsx';
import Tooltip from '../../components/Tooltip.jsx';

export const name = 'Tooltip';
export const description =
  'Names icon buttons and holds short help, on hover, focus, or tap.';
export const usage = `import { Settings } from 'lucide-react';
import Button from './components/Button.jsx';
import InfoTip from './components/InfoTip.jsx';
import Tooltip from './components/Tooltip.jsx';

<Tooltip>
  <Button variant="ghost" aria-label="Open Settings">
    <Settings aria-hidden="true" size={20} />
  </Button>
</Tooltip>

<InfoTip id="range-tip" label="About Time in Range">
  The share of readings inside your target range.
</InfoTip>`;

export default function TooltipDemo() {
  return (
    <div className="demo-row">
      <Tooltip>
        <Button variant="ghost" aria-label="Open Settings">
          <Settings aria-hidden="true" size={20} />
        </Button>
      </Tooltip>
      <Tooltip content="Sunday, December 20" side="bottom">
        <Button variant="secondary" size="sm">
          Below the Button
        </Button>
      </Tooltip>
      <span className="demo-label">
        Time in Range
        <InfoTip id="tooltip-demo-tip" label="About Time in Range">
          The share of readings inside your target range.
        </InfoTip>
      </span>
    </div>
  );
}
