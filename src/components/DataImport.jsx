import { useRef, useState } from 'react';
import { DATA_SOURCE_FEATURES } from '../config/dataSources.js';
import { parseDexcomClarity } from '../lib/dexcomClarity.js';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import Input from './Input.jsx';

export default function DataImport({
  onImport,
  share,
  onShareConnect,
  empty = false,
}) {
  const inputRef = useRef(null);
  const [dataSourceError, setDataSourceError] = useState('');
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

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

  async function handleShare(event) {
    event.preventDefault();
    setDataSourceError('');
    try {
      await onShareConnect(firstName, username, password);
      setPassword('');
      setShowLoginForm(false);
    } catch (connectError) {
      setDataSourceError(
        connectError.message ||
          'Could not connect to Dexcom. Please try again.',
      );
    }
  }

  const visibleError =
    dataSourceError ||
    share.error ||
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
          <form className="card form-login" onSubmit={handleShare}>
            <Input
              autoComplete="given-name"
              className="form-login-username"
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
            <Button type="submit" variant="primary" disabled={share.loading}>
              <Icon name="Droplets" size={17} /> Connect Dexcom{' '}
              <Icon name="ArrowRight" />
            </Button>
          </form>
        )}
      </>
    </div>
  );
}
