import { useState } from 'react';
import Dropdown from '../../components/Dropdown.jsx';

export const name = 'Dropdown';
export const description =
  'Presents a menu of icon-led actions supplied by the parent context.';

const OPTION_DEFINITIONS = Object.freeze([
  { id: 'view', icon: 'Search', label: 'View' },
  { id: 'edit', icon: 'Pencil', label: 'Edit' },
  { id: 'add', icon: 'Plus', label: 'Add' },
  { id: 'delete', icon: 'Trash', label: 'Delete' },
]);

export default function DropdownDemo() {
  const [selectedOption, setSelectedOption] = useState(null);

  return (
    <Dropdown
      trigger="Dropdown"
      triggerClassName="button button-secondary"
      options={OPTION_DEFINITIONS.map((option) => ({
        ...option,
        active: selectedOption === option.id,
        onClick: () => setSelectedOption(option.id),
      }))}
    />
  );
}
