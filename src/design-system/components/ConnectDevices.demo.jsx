import ConnectDevices from '../../components/ConnectDevices.jsx';

export const name = 'Connect Devices';
export const section = 'site';
// JSX for the link; this demo just reloads fully in development
// eslint-disable-next-line react-refresh/only-export-components
export const description = (
  <>
    Action button that launches the <a href="#connectwizard">Connect Wizard</a>{' '}
    from the home screen.
  </>
);
export const usage = `import ConnectDevices from './components/ConnectDevices.jsx';

<ConnectDevices
  share={share}
  onImport={importReadings}
  onShareConnect={connectDexcom}
/>`;

const SHARE_STATUS = { configured: true, loading: false, error: '' };

export default function ConnectDevicesDemo() {
  return (
    <ConnectDevices
      onImport={() => {}}
      onShareConnect={async () => {}}
      share={SHARE_STATUS}
    />
  );
}
