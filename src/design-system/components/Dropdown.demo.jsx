import { useState } from 'react';
import Dropdown from '../../components/Dropdown.jsx';
import Input from '../../components/Input.jsx';
import { contracts } from '../contracts/components.js';

export const name = 'Dropdown';
export const description =
  'A menu of options that opens on demand, used to pick a value or trigger an action from the current view.';
export const usage = `import Dropdown from './components/Dropdown.jsx';

<Dropdown
  trigger="Choose Range"
  triggerClassName="button button-secondary"
  options={[{ id: 'today', label: 'Today', onClick: showToday }]}
/>`;

const OPTION_DEFINITIONS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month', disabled: true },
];

export default function DropdownDemo() {
  const [state, setState] = useState(contracts.Dropdown.defaultState);
  const [selectedOption, setSelectedOption] = useState(
    OPTION_DEFINITIONS[0].id,
  );

  return (
    <div className="demo-stack">
      <Input
        label="Dropdown State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(contracts.Dropdown.states).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Input>
      <Dropdown
        key={state}
        defaultOpen
        state={state}
        trigger="Choose Range"
        triggerClassName="button button-secondary"
        options={OPTION_DEFINITIONS.map((option) => ({
          ...option,
          active: selectedOption === option.id,
          onClick: () => setSelectedOption(option.id),
        }))}
      />
    </div>
  );
}
