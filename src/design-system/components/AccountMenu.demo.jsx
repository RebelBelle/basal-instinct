import AccountMenu from '../../components/AccountMenu.jsx';

export const name = 'Account Menu';
export const section = 'site';
export const description =
  "Opens the profile menu from the user's initial. It adds or disconnects a Nightscout pump when available, and disconnects Dexcom or removes imported CSV data, depending on the data source.";

export default function AccountMenuDemo() {
  return (
    <AccountMenu
      firstName="Alex"
      source="Dexcom Share"
      onClear={() => {}}
      pump={{ available: true, connected: false }}
      onAddPump={() => {}}
      onDisconnectPump={() => {}}
    />
  );
}
