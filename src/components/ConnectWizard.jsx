import { useEffect, useId, useRef, useState } from 'react';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import Input from './Input.jsx';

const STEPS = Object.freeze([
  Object.freeze({ id: 'glucose', label: 'Glucose' }),
  Object.freeze({ id: 'pump', label: 'Pump' }),
  Object.freeze({ id: 'done', label: 'Done' }),
]);

const COPY = Object.freeze({
  cancel: 'Cancel',
  glucose: {
    heading: 'Connect your Dexcom',
  },
  pump: {
    heading: 'Add your insulin pump',
    body: 'If your pump syncs to Nightscout, connect it to see pump data. You can skip and add it later.',
    tokenHint:
      'In Nightscout, open Admin Tools and copy a token with the readable role.',
  },
  done: {
    heading: 'You’re all set',
    body: 'Here’s what Basal Instinct will show you.',
    glucose: 'Dexcom glucose readings',
    pump: 'Pump basal, boluses, and temp rates',
    pumpSkipped: 'No pump yet. Add one anytime from your profile menu.',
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
            <span className="wizard-step-marker" aria-hidden="true">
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
  const steps = pumpAvailable
    ? STEPS
    : STEPS.filter((step) => step.id !== 'pump');
  const headingId = useId();
  const [stepId, setStepId] = useState(initialStep);
  const headingRef = useRef(null);

  // Move focus to each step's heading, so keyboard and screen-reader users
  // land on the new content instead of the body when the button unmounts.
  useEffect(() => {
    headingRef.current?.focus();
  }, [stepId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [token, setToken] = useState('');
  const [pumpJustConnected, setPumpJustConnected] = useState(false);
  const showPumpConnected = pumpConnected || pumpJustConnected;

  const nextStepAfter = (id) =>
    steps[steps.findIndex((step) => step.id === id) + 1]?.id ?? 'done';

  async function submit(event, action, fromStep) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action();
      setStepId(nextStepAfter(fromStep));
    } catch (submitError) {
      setError(
        submitError.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[stepId];
  const cancelButton = onCancel && (
    <Button variant="text" disabled={busy} onClick={onCancel}>
      {COPY.cancel}
    </Button>
  );

  return (
    <section className="card connect-wizard" aria-labelledby={headingId}>
      <Stepper steps={steps} currentId={stepId} />

      <div className="wizard-panel" key={stepId}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {copy.heading}
        </h2>
        {copy.body && <p className="wizard-body">{copy.body}</p>}

        {stepId === 'glucose' && (
          <form
            className="wizard-form"
            onSubmit={(event) =>
              submit(
                event,
                async () => {
                  await onDexcomConnect(firstName, username, password);
                  setPassword('');
                },
                'glucose',
              )
            }>
            <Input
              autoComplete="given-name"
              label="First Name"
              maxLength={50}
              onChange={(event) => setFirstName(event.target.value)}
              required
              value={firstName}
            />
            <Input
              autoComplete="username"
              label="Dexcom Username or Email"
              onChange={(event) => setUsername(event.target.value)}
              required
              value={username}
            />
            <Input
              autoComplete="current-password"
              label="Dexcom Password"
              onChange={(event) => setPassword(event.target.value)}
              required
              value={password}
              variant="password"
            />
            <div className="wizard-actions">
              {cancelButton}
              <Button type="submit" variant="primary" disabled={busy}>
                <Icon name="Droplets" size={17} />
                {busy ? 'Connecting…' : 'Connect Dexcom'}
                <Icon name="ArrowRight" />
              </Button>
            </div>
          </form>
        )}

        {stepId === 'pump' && (
          <form
            className="wizard-form"
            onSubmit={(event) =>
              submit(
                event,
                async () => {
                  await onPumpConnect(siteUrl, token);
                  setToken('');
                  setPumpJustConnected(true);
                },
                'pump',
              )
            }>
            <Input
              autoComplete="url"
              inputMode="url"
              label="Nightscout Site URL"
              onChange={(event) => setSiteUrl(event.target.value)}
              placeholder="https://your-site.example.com"
              required
              value={siteUrl}
            />
            <Input
              autoComplete="off"
              hint={COPY.pump.tokenHint}
              label="Read Token"
              onChange={(event) => setToken(event.target.value)}
              required
              value={token}
              variant="password"
            />
            <div className="wizard-actions">
              {cancelButton}
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? 'Connecting…' : 'Connect Pump'}
                <Icon name="ArrowRight" />
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setStepId('done');
                }}>
                Skip for Now
              </Button>
            </div>
          </form>
        )}

        {stepId === 'done' && (
          <>
            <ul className="wizard-summary">
              <li className="wizard-summary-connected">
                <Icon name="Check" size={16} strokeWidth={3} />
                {COPY.done.glucose}
              </li>
              {pumpAvailable && (
                <li
                  className={
                    showPumpConnected
                      ? 'wizard-summary-connected'
                      : 'wizard-summary-skipped'
                  }>
                  <Icon
                    name={showPumpConnected ? 'Check' : 'Plus'}
                    size={16}
                    strokeWidth={3}
                  />
                  {showPumpConnected ? COPY.done.pump : COPY.done.pumpSkipped}
                </li>
              )}
            </ul>
            <div className="wizard-actions">
              <Button variant="primary" onClick={onFinish}>
                Open My Dashboard <Icon name="ArrowRight" />
              </Button>
            </div>
          </>
        )}

        <div className="form-error" role="alert">
          {error && <p>{error}</p>}
        </div>
      </div>
    </section>
  );
}
