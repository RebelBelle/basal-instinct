import { useState } from 'react';
import Input from '../../components/Input.jsx';

export const name = 'Input';
export const description =
  'Form controls for collecting text or selection values, including error feedback and validation states.';
export const usage = `import Input from './components/Input.jsx';

<Input
  icon="Link"
  label="Nightscout URL"
  variant="url"
  hint="Such as http://localhost:1337"
  error={error}
/>`;

const STATES = {
  default: 'Default',
  disabled: 'Disabled',
  error: 'Error',
};

export default function InputDemo() {
  const [state, setState] = useState('default');
  const isError = state === 'error';
  const stateProps = {
    disabled: state === 'disabled',
  };

  return (
    <div className="demo-stack">
      <Input
        label="Input State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        {Object.entries(STATES).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Input>
      <div className="demo-grid-3">
        <Input
          icon="UserRound"
          label="Text Input"
          placeholder="you@example.com"
          error={isError ? 'Enter a valid value' : undefined}
          {...stateProps}
        />
        <Input
          icon="Lock"
          label="Password Input"
          variant="password"
          error={isError ? 'Enter a valid password' : undefined}
          {...stateProps}
        />
        <Input
          icon="KeyRound"
          label="Token Input"
          variant="secret"
          tip="Masked like a password, but never saved as one."
          error={isError ? 'Enter a valid token' : undefined}
          {...stateProps}
        />
        <Input
          icon="Link"
          label="URL Input"
          variant="url"
          hint="Such as http://localhost:1337"
          error={isError ? 'Enter a valid address' : undefined}
          {...stateProps}
        />
        <Input
          defaultValue=""
          label="Select Input"
          variant="select"
          error={isError ? 'Choose an option' : undefined}
          {...stateProps}>
          <option disabled value="">
            Choose an option
          </option>
          <option value="one">Option One</option>
          <option value="two">Option Two</option>
        </Input>
      </div>
    </div>
  );
}
