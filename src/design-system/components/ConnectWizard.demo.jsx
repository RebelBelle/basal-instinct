import { useState } from 'react';
import ConnectWizard from '../../components/ConnectWizard.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Connect Wizard';
export const section = 'site';
export const description =
  'Guides first-time setup: Dexcom glucose first, then an optional Nightscout pump connection, then a summary. Choose a starting step to preview it; submitting simulates a successful connection.';

const STATES = {
  glucose: { label: 'Glucose Step', step: 'glucose', pumpConnected: false },
  pump: { label: 'Pump Step', step: 'pump', pumpConnected: false },
  doneWithPump: { label: 'Done With Pump', step: 'done', pumpConnected: true },
  doneSkipped: {
    label: 'Done Without Pump',
    step: 'done',
    pumpConnected: false,
  },
};

const simulateConnection = () =>
  new Promise((resolve) => window.setTimeout(resolve, 600));

export default function ConnectWizardDemo() {
  const [state, setState] = useState('glucose');
  const current = STATES[state];

  return (
    <div className="input-demo">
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
        pumpConnected={current.pumpConnected}
        onDexcomConnect={simulateConnection}
        onPumpConnect={simulateConnection}
        onFinish={() => {}}
      />
    </div>
  );
}
