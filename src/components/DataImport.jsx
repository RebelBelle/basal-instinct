import { useRef, useState } from 'react';
import { DATA_SOURCE_FEATURES } from '../config/dataSources.js';
import { parseDexcomClarity } from '../lib/dexcomClarity.js';
import Button from './Button.jsx';
import ConnectWizard from './ConnectWizard.jsx';
import Icon from './Icon.jsx';

export default function DataImport({
  onImport,
  share,
  onShareConnect,
  pump = { available: false, connected: false },
  onPumpConnect = async () => {},
  onFinish = () => {},
  initialStep,
  empty = false,
}) {
  const inputRef = useRef(null);
  const [dataSourceError, setDataSourceError] = useState('');
  const [showLoginForm, setShowLoginForm] = useState(Boolean(initialStep));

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
    <div className={`import-area${empty ? ' hero-import' : ''}`}>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept=".csv,text/csv"
        onChange={handleFile}
      />
      <>
        {(!showLoginForm || DATA_SOURCE_FEATURES.clarityCsvImport) && (
          <div className="data-actions">
            {!showLoginForm && (
              <Button
                variant="primary"
                onClick={() => setShowLoginForm(true)}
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
          />
        )}
      </>
    </div>
  );
}
