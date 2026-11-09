import RangeDropdown from '../../components/RangeDropdown.jsx';

export const name = 'Range Dropdown';
export const section = 'site';
export const description =
  'A compact menu of icon-labelled actions. It is not used in the app yet.';

const OPTIONS = [
  { id: 'edit', icon: 'Pencil', label: 'Edit Range' },
  { id: 'add', icon: 'Plus', label: 'Add Range' },
  { id: 'delete', icon: 'Trash', label: 'Delete Range' },
];

export default function RangeDropdownDemo() {
  return (
    <div className="dropdown-container">
      <RangeDropdown
        options={OPTIONS.map((option) => ({ ...option, onClick: () => {} }))}
      />
    </div>
  );
}
