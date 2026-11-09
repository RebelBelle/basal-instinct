import { isDexcomShareSource } from '../config/dataSources.js';
import Dropdown from './Dropdown.jsx';
import Icon from './Icon.jsx';

export default function AccountMenu({ firstName, source, onClear }) {
  const isLive = isDexcomShareSource(source);

  return (
    <Dropdown
      trigger={
        !firstName ? (
          <Icon name="UserRound" size={17} />
        ) : (
          firstName.charAt(0).toUpperCase()
        )
      }
      triggerLabel={
        firstName ? `Open Profile Menu for ${firstName}` : 'Open Profile Menu'
      }
      triggerClassName="avatar"
      className="account-dropdown"
      options={[
        {
          id: 'clear-data',
          icon: 'LogOut',
          label: isLive ? 'Disconnect Dexcom' : 'Remove CSV Data',
          onClick: onClear,
        },
      ]}
    />
  );
}
