import DataImport from '../../components/DataImport.jsx';

export const name = 'Data Import';
export const section = 'site';
export const description =
  'Connects a Dexcom account or imports a Clarity CSV export. Choose Connect Dexcom to preview the sign-in form; this example does not submit anything.';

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
