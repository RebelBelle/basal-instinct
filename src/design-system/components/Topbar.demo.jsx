import Button from '../../components/Button.jsx';
import Topbar from '../../components/Topbar.jsx';

export const name = 'Header';
export const section = 'site';
export const description =
  'Keeps the logo, theme toggle, and your menu or next action on top.';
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
