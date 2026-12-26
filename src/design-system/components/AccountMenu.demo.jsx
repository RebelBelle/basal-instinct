import { useState } from 'react';
import AccountMenu from '../../components/AccountMenu.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Account Menu';
export const section = 'site';
export const description =
  'User menu for viewing options such as settings, disconnecting devices, or signing out.';
export const usage = `import AccountMenu from './components/AccountMenu.jsx';

<AccountMenu
  firstName={firstName}
  dexcomHealth={dexcomHealth}
  pump={pump}
  pumpHealth={pumpHealth}
  onAddPump={addPump}
  onSignOut={signOut}
/>`;

const OK = { state: 'ok', label: 'Updated 2 min ago' };

const STATES = {
  healthy: {
    label: 'All Connected',
    dexcom: OK,
    pump: {
      connected: true,
      health: { state: 'ok', label: 'Updated 4 min ago' },
    },
  },
  noPump: {
    label: 'No Pump',
    dexcom: OK,
    pump: {
      connected: false,
      health: { state: 'off', label: 'Not connected' },
    },
  },
  stale: {
    label: 'Pump Stale',
    dexcom: OK,
    pump: {
      connected: true,
      health: { state: 'stale', label: 'No new data for 45 min' },
    },
  },
  failing: {
    label: 'Dexcom Failing',
    dexcom: {
      state: 'failing',
      label: 'Can’t reach Dexcom. Retrying every minute.',
    },
    pump: {
      connected: true,
      health: { state: 'ok', label: 'Updated 4 min ago' },
    },
  },
};

export default function AccountMenuDemo() {
  const [state, setState] = useState('healthy');
  const current = STATES[state];

  return (
    <div className="demo-stack">
      <Input
        label="Account Menu State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, item]) => (
          <option key={value} value={value}>
            {item.label}
          </option>
        ))}
      </Input>
      <AccountMenu
        key={state}
        defaultOpen
        firstName="Alex"
        dexcomHealth={current.dexcom}
        pump={{ available: true, connected: current.pump.connected }}
        pumpHealth={current.pump.health}
        onAddPump={() => {}}
        onDisconnectDexcom={async () => {}}
        onDisconnectPump={async () => {}}
        onSignOut={async () => {}}
      />
    </div>
  );
}
