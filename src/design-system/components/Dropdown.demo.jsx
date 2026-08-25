import { useState } from 'react';
import Button from '../../components/Button.jsx';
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
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="dropdown-container">
      <Button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="dropdown-trigger"
        onClick={() => setIsOpen((current) => !current)}
        variant="secondary"
      >
        Dropdown
      </Button>
      {isOpen && <Dropdown options={OPTION_DEFINITIONS} />}
    </div>
  );
}
