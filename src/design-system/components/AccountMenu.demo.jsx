import { useState } from 'react';
import AccountMenu from '../../components/AccountMenu.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Account Menu';
export const section = 'site';
export const description =
  "Opens the profile menu from the user's initial. Each connection shows its status with a disconnect button beside it, and Sign Out forgets every connection. Disconnecting and signing out ask for confirmation because reconnecting needs credentials. A dot on the initial flags a stale or failing connection. Choose a state to preview it; nothing is disconnected here.";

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
    <div className="input-demo">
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
