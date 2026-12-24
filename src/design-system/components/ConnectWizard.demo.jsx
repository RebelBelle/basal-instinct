import { useState } from 'react';
import ConnectWizard from '../../components/ConnectWizard.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Connect Wizard';
export const section = 'site';
export const description =
  'First-time setup for Dexcom, then an optional pump. Simulated here.';
export const usage = `import ConnectWizard from './components/ConnectWizard.jsx';

<ConnectWizard
  initialStep="glucose"
  pumpAvailable
  onDexcomConnect={connectDexcom}
  onPumpConnect={connectPump}
  onFinish={close}
/>`;

const STATES = {
  glucose: { label: 'Glucose Step', step: 'glucose' },
  pump: { label: 'Pump Step', step: 'pump' },
};

const simulateConnection = () =>
  new Promise((resolve) => window.setTimeout(resolve, 600));

export default function ConnectWizardDemo() {
  const [state, setState] = useState('glucose');
  const current = STATES[state];

  return (
    <div className="demo-stack">
      <Input
        label="Connect Wizard State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <ConnectWizard
        key={state}
        initialStep={current.step}
        pumpAvailable
        onDexcomConnect={simulateConnection}
        onPumpConnect={simulateConnection}
        onFinish={() => {}}
      />
    </div>
  );
}
