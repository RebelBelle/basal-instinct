import { useState } from 'react';
import { needsAttention } from '../lib/connectionHealth.js';
import { ROUTES } from '../lib/routes.js';
import Dialog from './Dialog.jsx';
import Dropdown from './Dropdown.jsx';
import Icon from './Icon.jsx';

// Disconnecting forgets stored credentials, which can be hard to find again,
// so those actions ask first. Adding a pump does not.
const CONFIRM_COPY = Object.freeze({
  dexcom: {
    title: 'Disconnect Dexcom?',
    body: 'This forgets your Dexcom sign-in. You’ll need to sign in again.',
  },
  pump: {
    title: 'Disconnect Pump?',
    body: 'This forgets your Nightscout details. You’ll need to add your pump again.',
  },
  signOut: {
    title: 'Sign Out?',
    body: 'This disconnects everything. You’ll need to sign in again.',
  },
});

function ConnectionSummary({ name, health }) {
  return (
    <div className="connection-status" data-state={health.state}>
      <span className="connection-status-dot" aria-hidden="true" />
      <span className="connection-status-name">{name}</span>
      <span className="connection-status-label">{health.label}</span>
    </div>
  );
}

export default function AccountMenu({
  firstName,
  dexcomHealth,
  pump,
  pumpHealth,
  onAddPump,
  onDisconnectDexcom,
  onDisconnectPump,
  onSignOut,
  defaultOpen,
}) {
  const [confirming, setConfirming] = useState(null);
  const confirmHandlers = {
    dexcom: onDisconnectDexcom,
    pump: onDisconnectPump,
    signOut: onSignOut,
  };

  const showPump = Boolean(pump?.available && pumpHealth);
  const connections = [
    dexcomHealth && {
      type: 'content',
      id: 'dexcom',
      label: 'Dexcom',
      content: <ConnectionSummary name="Dexcom" health={dexcomHealth} />,
      action: {
        icon: 'Unlink',
        label: 'Disconnect Dexcom',
        onClick: () => setConfirming('dexcom'),
      },
    },
    showPump && {
      type: 'content',
      id: 'pump',
      label: 'Pump',
      content: <ConnectionSummary name="Pump" health={pumpHealth} />,
      action: pump.connected
        ? {
            icon: 'Unlink',
            label: 'Disconnect Pump',
            onClick: () => setConfirming('pump'),
          }
        : { icon: 'Plus', label: 'Add Pump', onClick: onAddPump },
    },
  ].filter(Boolean);
  const attention = [dexcomHealth, showPump && pumpHealth].some(needsAttention);
  const baseLabel = firstName
    ? `Open Profile Menu for ${firstName}`
    : 'Open Profile Menu';
  const copy = confirming ? CONFIRM_COPY[confirming] : null;

  return (
    <>
      <Dropdown
        defaultOpen={defaultOpen}
        trigger={
          !firstName ? (
            <Icon name="UserRound" size={16} />
          ) : (
            firstName.charAt(0).toUpperCase()
          )
        }
        triggerLabel={
          attention ? `${baseLabel} (a connection needs attention)` : baseLabel
        }
        triggerClassName={`avatar${attention ? ' avatar-attention' : ''}`}
        className="account-dropdown"
        options={[
          ...(connections.length
            ? [
                {
                  type: 'content',
                  id: 'connections-heading',
                  content: (
                    <p className="connection-status-heading">Connections</p>
                  ),
                },
                ...connections,
                { type: 'separator', id: 'connections-separator' },
              ]
            : []),
          {
            id: 'settings',
            icon: 'Settings',
            label: 'Settings',
            onClick: () => window.location.assign(ROUTES.settings),
          },
          {
            id: 'sign-out',
            icon: 'LogOut',
            label: 'Sign Out',
            onClick: () => setConfirming('signOut'),
          },
        ]}
      />
      <Dialog
        open={Boolean(copy)}
        title={copy?.title}
        onCancel={() => setConfirming(null)}
        onConfirm={async () => {
          await confirmHandlers[confirming]();
          setConfirming(null);
        }}>
        {copy && <p>{copy.body}</p>}
      </Dialog>
    </>
  );
}
