import { useEffect, useRef, useState } from 'react';
import { DATA_SOURCE_FEATURES } from '../config/dataSources.js';
import { parseDexcomClarity } from '../lib/dexcomClarity.js';
import Button from './Button.jsx';
import ConnectWizard from './ConnectWizard.jsx';
import Icon from './Icon.jsx';

export default function ConnectDevices({
  onImport,
  share,
  onShareConnect,
  pump = { available: false, connected: false },
  onPumpConnect = async () => {},
  onFinish = () => {},
  initialStep,
  empty = false,
  // Optional control from a parent that animates the swap; without it the
  // wizard opens and closes on its own.
  wizardOpen,
  onWizardOpen,
  onWizardCancel,
}) {
  const inputRef = useRef(null);
  const connectRef = useRef(null);
  const [dataSourceError, setDataSourceError] = useState('');
  const [ownWizardOpen, setOwnWizardOpen] = useState(Boolean(initialStep));
  const controlled = wizardOpen !== undefined;
  const showLoginForm = controlled ? wizardOpen : ownWizardOpen;
  const openWizard = controlled ? onWizardOpen : () => setOwnWizardOpen(true);
  const cancelWizard =
    onWizardCancel ?? (initialStep ? undefined : () => setOwnWizardOpen(false));

  // When the wizard closes, return focus to the button that opened it.
  const wasOpen = useRef(showLoginForm);
  useEffect(() => {
    if (wasOpen.current && !showLoginForm) connectRef.current?.focus();
    wasOpen.current = showLoginForm;
  }, [showLoginForm]);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setDataSourceError('');
    try {
      onImport(parseDexcomClarity(await file.text()), file.name);
    } catch (importError) {
      setDataSourceError(
        importError.message ||
          'Could not import this CSV. Please try another Dexcom Clarity export.',
      );
    } finally {
      event.target.value = '';
    }
  }

  const visibleError =
    dataSourceError ||
    (!showLoginForm && share.error) ||
    (!share.configured
      ? 'Dexcom connections are temporarily unavailable. Please try again later.'
      : '');

  return (
    <div className={`connect-area${empty ? ' hero-connect' : ''}`}>
      {/* Opened only by the Import CSV button, so it stays out of the tab order. */}
      {DATA_SOURCE_FEATURES.clarityCsvImport && (
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept=".csv,text/csv"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFile}
        />
      )}
      <>
        {(!showLoginForm || DATA_SOURCE_FEATURES.clarityCsvImport) && (
          <div className="connect-actions">
            {!showLoginForm && (
              <Button
                ref={connectRef}
                variant="primary"
                onClick={openWizard}
                disabled={share.loading || !share.configured}
                aria-expanded={showLoginForm}>
                <Icon name="Droplets" size={17} /> Connect Dexcom{' '}
                <Icon name="ArrowRight" />
              </Button>
            )}
            {DATA_SOURCE_FEATURES.clarityCsvImport && (
              <Button
                variant="secondary"
                onClick={() => inputRef.current?.click()}>
                Import CSV
              </Button>
            )}
          </div>
        )}
        <div className="form-error" role="alert">
          {visibleError && <p>{visibleError}</p>}
        </div>
        {showLoginForm && (
          <ConnectWizard
            initialStep={initialStep}
            pumpAvailable={pump.available}
            pumpConnected={pump.connected}
            onDexcomConnect={onShareConnect}
            onPumpConnect={onPumpConnect}
            onFinish={onFinish}
            onCancel={cancelWizard}
          />
        )}
      </>
    </div>
  );
}
