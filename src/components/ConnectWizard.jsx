import { useEffect, useId, useRef, useState } from 'react';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import Input from './Input.jsx';

const STEPS = Object.freeze([
  Object.freeze({ id: 'glucose', label: 'Glucose' }),
  Object.freeze({ id: 'pump', label: 'Pump' }),
]);

const COPY = Object.freeze({
  cancel: 'Cancel',
  // Shown under an empty required field when the form is submitted.
  missing: {
    username: 'Enter your Dexcom username or email',
    password: 'Enter your Dexcom password',
    siteUrl: 'Enter your Nightscout site URL',
    token: 'Enter your read token',
  },
  // Example values, not repeats of the labels
  placeholder: {
    username: 'you@example.com',
    firstName: 'What should we call you?',
  },
  glucose: {
    heading: 'Connect your Dexcom',
  },
  pump: {
    heading: 'Add your insulin pump',
    skip: 'Skip for Now',
    tokenTip:
      'In Nightscout, open Admin Tools and copy a token with the readable role.',
  },
});

function Stepper({ steps, currentId }) {
  const currentIndex = steps.findIndex((step) => step.id === currentId);
  return (
    <ol className="wizard-steps">
      {steps.map((step, index) => {
        const state =
          index < currentIndex
            ? 'complete'
            : index === currentIndex
              ? 'current'
              : 'upcoming';
        return (
          <li
            key={step.id}
            className={`wizard-step wizard-step-${state}`}
            aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={`wizard-step-marker${state === 'current' ? ' wizard-step-marker-current' : ''}`}
              aria-hidden="true">
              {state === 'complete' ? (
                <Icon name="Check" size={14} strokeWidth={3} />
              ) : (
                index + 1
              )}
            </span>
            {step.label}
            {state === 'complete' && (
              <span className="visually-hidden"> (Complete)</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function ConnectWizard({
  initialStep = 'glucose',
  pumpAvailable,
  pumpConnected,
  onDexcomConnect,
  onPumpConnect,
  onFinish,
  onCancel,
}) {
  // Fixed when the wizard opens: connecting the pump mid-flow must not remove
  // the step the user is on. The pump step is left out when there's no pump
  // option or a pump is already connected, unless the wizard starts on it.
  const [steps] = useState(() =>
    STEPS.filter(
      (step) =>
        step.id !== 'pump' ||
        initialStep === 'pump' ||
        (pumpAvailable && !pumpConnected),
    ),
  );
  const headingId = useId();
  const [stepId, setStepId] = useState(initialStep);
  const headingRef = useRef(null);

  // Move focus to each step's heading, so keyboard and screen-reader users
  // land on the new content instead of the body when the button unmounts.
  useEffect(() => {
    headingRef.current?.focus();
  }, [stepId]);
  const [busy, setBusy] = useState(false);
  // Field name to message, each shown under its field where a hint would go.
  const [errors, setErrors] = useState({});
  const [firstName, setFirstName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [token, setToken] = useState('');

  // The last step opens the dashboard as soon as it's done or skipped.
  function advanceFrom(id) {
    const nextId = steps[steps.findIndex((step) => step.id === id) + 1]?.id;
    if (nextId) setStepId(nextId);
    else onFinish();
  }

  // The app checks required fields itself (the forms use noValidate), so
  // every error looks the same and sits under its field. Errors the server
  // doesn't tie to a field go under the step's last one.
  async function submit(event, { action, fromStep, required, lastField }) {
    event.preventDefault();
    const missing = Object.fromEntries(
      Object.entries(required)
        .filter(([, value]) => !value.trim())
        .map(([field]) => [field, COPY.missing[field]]),
    );
    const firstMissing = Object.keys(missing)[0];
    if (firstMissing) {
      setErrors(missing);
      event.currentTarget.elements[firstMissing]?.focus();
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await action();
      advanceFrom(fromStep);
    } catch (submitError) {
      setErrors({
        [submitError.field || lastField]:
          submitError.message || 'Something went wrong. Please try again',
      });
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[stepId];
  // Editing a field clears its error. `name` lets submit focus the field.
  const fieldProps = (field, value, setValue) => ({
    error: errors[field],
    name: field,
    onChange: (event) => {
      setValue(event.target.value);
      if (errors[field])
        setErrors((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([name]) => name !== field),
          ),
        );
    },
    value,
  });
  const cancelButton = onCancel && (
    <Button variant="text" size="sm" disabled={busy} onClick={onCancel}>
      {COPY.cancel}
    </Button>
  );

  return (
    <section className="card connect-wizard" aria-labelledby={headingId}>
      {steps.length > 1 && <Stepper steps={steps} currentId={stepId} />}

      <div className="wizard-panel" key={stepId}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {copy.heading}
        </h2>
        {copy.body && <p className="wizard-body">{copy.body}</p>}

        {stepId === 'glucose' && (
          <form
            className="wizard-form"
            noValidate
            onSubmit={(event) =>
              submit(event, {
                action: async () => {
                  await onDexcomConnect(firstName, username, password);
                  setPassword('');
                },
                fromStep: 'glucose',
                required: { username, password },
                lastField: 'password',
              })
            }>
            <Input
              autoComplete="username"
              icon="UserRound"
              label="Username or Email"
              placeholder={COPY.placeholder.username}
              required
              {...fieldProps('username', username, setUsername)}
            />
            <Input
              autoComplete="current-password"
              icon="Lock"
              label="Password"
              required
              {...fieldProps('password', password, setPassword)}
              variant="password"
            />
            <Input
              autoComplete="given-name"
              icon="Smile"
              label="First Name (optional)"
              placeholder={COPY.placeholder.firstName}
              maxLength={50}
              {...fieldProps('firstName', firstName, setFirstName)}
            />
            <div className="wizard-actions">
              <Button type="submit" variant="primary" disabled={busy}>
                <Icon name="Droplets" size={17} />
                {busy ? 'Connecting…' : 'Connect Dexcom'}
                <Icon name="ArrowRight" />
              </Button>
              {cancelButton}
            </div>
          </form>
        )}

        {stepId === 'pump' && (
          <form
            className="wizard-form"
            noValidate
            onSubmit={(event) =>
              submit(event, {
                action: async () => {
                  await onPumpConnect(siteUrl, token);
                  setToken('');
                },
                fromStep: 'pump',
                required: { siteUrl, token },
                lastField: 'token',
              })
            }>
            {/* The token is a masked text field, not a password field, so
                browsers don't save the URL and token as a login and later
                fill them into the Dexcom sign-in. */}
            <Input
              autoComplete="url"
              icon="Link"
              label="Nightscout Site URL"
              required
              {...fieldProps('siteUrl', siteUrl, setSiteUrl)}
              variant="url"
            />
            <Input
              data-1p-ignore
              data-bwignore
              data-lpignore="true"
              icon="KeyRound"
              label="Read Token"
              tip={COPY.pump.tokenTip}
              required
              {...fieldProps('token', token, setToken)}
              variant="secret"
            />
            {/* Two actions only. Started on this step (Add Pump), leaving is
                Cancel; mid-setup, Dexcom is already connected, so the quiet
                way out is Skip, which opens the dashboard. Either sits below
                Connect Pump, as Cancel does on the Dexcom step. */}
            <div className="wizard-actions">
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? 'Connecting…' : 'Connect Pump'}
                <Icon name="ArrowRight" />
              </Button>
              {initialStep === 'pump' ? (
                cancelButton
              ) : (
                <Button
                  variant="text"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setErrors({});
                    advanceFrom('pump');
                  }}>
                  {COPY.pump.skip}
                </Button>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
