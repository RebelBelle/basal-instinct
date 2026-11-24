import { useEffect, useState } from 'react';
import {
  disconnectDexcomShare,
  getDexcomShareStatus,
} from '../lib/dexcomShareApi.js';
import {
  disconnectNightscout,
  getNightscoutStatus,
} from '../lib/nightscoutApi.js';
import { ROUTES } from '../lib/routes.js';
import { clearUserFirstName, getUserFirstName } from '../lib/userContext.js';
import AccountMenu from './AccountMenu.jsx';

// Pages outside the dashboard don't load readings, so they can only say
// whether a connection is on, not how fresh its data is.
const CONNECTED = Object.freeze({ state: 'ok', label: 'Connected' });
const NOT_CONNECTED = Object.freeze({ state: 'off', label: 'Not connected' });

/**
 * The Account Menu for pages other than the dashboard, such as Settings and
 * the Medical Disclaimer. It shows once Dexcom is connected, like the
 * dashboard's. Adding a pump opens the dashboard, where the wizard lives;
 * disconnecting reloads the page and signing out goes home.
 */
export default function PageAccountMenu() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getDexcomShareStatus().catch(() => ({})),
      getNightscoutStatus().catch(() => ({})),
    ]).then(([dexcom, nightscout]) => {
      if (!cancelled)
        setStatus({
          dexcom: Boolean(dexcom.connected),
          pump: {
            available: Boolean(nightscout.configured),
            connected: Boolean(nightscout.connected),
          },
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status?.dexcom) return null;

  return (
    <AccountMenu
      firstName={getUserFirstName()}
      dexcomHealth={CONNECTED}
      pump={status.pump}
      pumpHealth={status.pump.connected ? CONNECTED : NOT_CONNECTED}
      onAddPump={() => window.location.assign(ROUTES.dashboard)}
      onDisconnectDexcom={async () => {
        await disconnectDexcomShare();
        window.location.assign(ROUTES.home);
      }}
      onDisconnectPump={async () => {
        await disconnectNightscout();
        window.location.reload();
      }}
      onSignOut={async () => {
        await Promise.all([
          disconnectDexcomShare(),
          status.pump.connected ? disconnectNightscout() : null,
        ]);
        clearUserFirstName();
        window.location.assign(ROUTES.home);
      }}
    />
  );
}
