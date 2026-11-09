import AccountMenu from '../../components/AccountMenu.jsx';

export const name = 'Account Menu';
export const section = 'site';
export const description =
  "Opens the profile menu from the user's initial. Its action disconnects Dexcom or removes imported CSV data, depending on the data source.";

export default function AccountMenuDemo() {
  return (
    <AccountMenu firstName="Alex" source="Dexcom Share" onClear={() => {}} />
  );
}
