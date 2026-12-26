import AccountMenu from '../../components/AccountMenu.jsx';
import Topbar from '../../components/Topbar.jsx';

export const name = 'Header';
export const section = 'site';
export const description =
  'Persistent top bar housing the logo, light/dark mode toggle, account actions, and menu.';
export const usage = `import AccountMenu from './components/AccountMenu.jsx';
import Topbar from './components/Topbar.jsx';

<Topbar>
  <AccountMenu {...account} />
</Topbar>`;

const OK = { state: 'ok', label: 'Updated 2 min ago' };

export default function TopbarDemo() {
  return (
    <Topbar>
      <AccountMenu
        firstName="Alex"
        dexcomHealth={OK}
        pump={{ available: true, connected: true }}
        pumpHealth={OK}
        onDisconnectDexcom={async () => {}}
        onDisconnectPump={async () => {}}
        onSignOut={async () => {}}
      />
    </Topbar>
  );
}
