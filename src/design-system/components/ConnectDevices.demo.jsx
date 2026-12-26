import ConnectDevices from '../../components/ConnectDevices.jsx';

export const name = 'Connect Devices';
export const section = 'site';
export const description = 'Opens the connection wizard from the home screen.';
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
