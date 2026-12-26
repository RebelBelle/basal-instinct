import Button from '../../components/Button.jsx';
import Topbar from '../../components/Topbar.jsx';

export const name = 'Header';
export const section = 'site';
export const description =
  'Persistent top bar housing the logo, light/dark mode toggle, account actions, and menu.';
export const usage = `import Topbar from './components/Topbar.jsx';

<Topbar>{actions}</Topbar>`;

export default function TopbarDemo() {
  return (
    <Topbar>
      <Button variant="secondary" size="sm" className="topbar-connect">
        Connect Dexcom
      </Button>
    </Topbar>
  );
}
