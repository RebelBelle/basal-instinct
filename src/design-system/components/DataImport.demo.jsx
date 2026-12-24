import DataImport from '../../components/DataImport.jsx';

export const name = 'Data Import';
export const section = 'site';
export const description = 'Opens the connection wizard from the home screen.';
export const usage = `import DataImport from './components/DataImport.jsx';

<DataImport
  share={share}
  onImport={importReadings}
  onShareConnect={connectDexcom}
/>`;

const SHARE_STATUS = { configured: true, loading: false, error: '' };

export default function DataImportDemo() {
  return (
    <DataImport
      onImport={() => {}}
      onShareConnect={async () => {}}
      share={SHARE_STATUS}
    />
  );
}
