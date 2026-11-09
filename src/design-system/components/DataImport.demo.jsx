import DataImport from '../../components/DataImport.jsx';

export const name = 'Data Import';
export const section = 'site';
export const description =
  'Starts the connection wizard from the home screen. Choose Connect Dexcom to open it; this example does not submit anything.';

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
