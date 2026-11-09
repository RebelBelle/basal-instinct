import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { isDexcomShareSource } from './config/dataSources.js';
import {
  glucoseStateFor,
  GLUCOSE_FRESHNESS,
  GLUCOSE_TARGET,
  GLUCOSE_NULL_PLACEHOLDER,
} from './config/glucose.js';
import {
  connectDexcomShare,
  disconnectDexcomShare,
  getDexcomShareReadings,
  getDexcomShareStatus,
} from './lib/dexcomShareApi.js';
import {
  connectNightscout,
  disconnectNightscout,
  getNightscoutStatus,
  getNightscoutTreatments,
} from './lib/nightscoutApi.js';
import { formatLongDate, formatTime } from './lib/dateFormatters.js';
import { summarizeDay, summarizeDayParts } from './lib/glucoseAnalytics.js';
import {
  getGreeting,
  getUserFirstName,
  setUserFirstName,
} from './lib/userContext.js';
import AccountMenu from './components/AccountMenu.jsx';
import Card from './components/Card.jsx';
import DataImport from './components/DataImport.jsx';
import EmptyStateVisual from './components/EmptyStateVisual.jsx';
import Icon from './components/Icon.jsx';
import MetricSummary from './components/MetricSummary.jsx';

const GlucoseChart = lazy(() => import('./components/GlucoseChart.jsx'));

const sampleEndTime = new Date();
sampleEndTime.setSeconds(0, 0);
sampleEndTime.setMinutes(Math.floor(sampleEndTime.getMinutes() / 5) * 5);

const sampleReadings = Array.from({ length: 289 }, (_, index) => {
  const hour = index / 12;
  const overnightDip = 3.05 * Math.exp(-Math.pow(hour - 3.8, 2) / 0.72);
  const breakfastRise = 5.1 * Math.exp(-Math.pow(hour - 8.4, 2) / 0.78);
  const afternoonRise = 4.3 * Math.exp(-Math.pow(hour - 15.5, 2) / 1.15);
  const gentleRhythm =
    0.45 * Math.sin(hour * 1.15) + 0.22 * Math.sin(hour * 3.1);
  const value = Math.max(
    2.8,
    Math.min(
      15.5,
      6.6 + gentleRhythm + breakfastRise + afternoonRise - overnightDip,
    ),
  );

  return {
    timestamp: new Date(
      sampleEndTime.getTime() - (288 - index) * 5 * 60 * 1000,
    ),
    value: Number(value.toFixed(1)),
  };
});

const timeRanges = [1, 3, 6, 12, 24];

const TREND_STYLES = Object.freeze({
  UP_FAST: { label: 'Rising Quickly', icon: 'ArrowUp' },
  UP: { label: 'Rising', icon: 'ArrowUp' },
  UP_GENTLE: { label: 'Rising Gently', icon: 'ArrowUpRight' },
  FLAT: { label: 'Steady', icon: 'ArrowRight' },
  DOWN_GENTLE: { label: 'Falling Gently', icon: 'ArrowDownRight' },
  DOWN: { label: 'Falling', icon: 'ArrowDown' },
  DOWN_FAST: { label: 'Falling Quickly', icon: 'ArrowDown' },
  UNKNOWN: { label: 'n/a', icon: 'ArrowRight' },
});

const DEXCOM_SHARE_TRENDS = Object.freeze({
  DoubleUp: TREND_STYLES.UP_FAST,
  SingleUp: TREND_STYLES.UP,
  FortyFiveUp: TREND_STYLES.UP_GENTLE,
  Flat: TREND_STYLES.FLAT,
  FortyFiveDown: TREND_STYLES.DOWN_GENTLE,
  SingleDown: TREND_STYLES.DOWN,
  DoubleDown: TREND_STYLES.DOWN_FAST,
});

const ADD_PUMP_COPY = Object.freeze({
  eyebrow: 'Connections',
  heading: 'Bring in your pump.',
});

const EMPTY_STATE_COPY = Object.freeze({
  eyebrow: 'A fresh beginning',
  heading: 'Your glucose story starts here.',
  steps: [
    [
      '01',
      "Know it's safe",
      'Link your Dexcom in seconds. Your data stays yours, never stored, never at risk.',
    ],
    [
      '02',
      "Know it's now",
      'New readings land instantly, so you always know where you stand.',
    ],
    [
      '03',
      "Know what's coming",
      'Smart forecasting flags a high or low before it hits, so you can act early.',
    ],
  ],
});

function EmptyState({ addingPump = false, ...dataImportProps }) {
  const copy = addingPump ? ADD_PUMP_COPY : EMPTY_STATE_COPY;
  return (
    <main className="main hero-main view-enter" id="top">
      <section className="hero-layout" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 id="hero-heading">{copy.heading}</h1>
          <DataImport
            empty
            initialStep={addingPump ? 'pump' : undefined}
            {...dataImportProps}
          />
        </div>
        <EmptyStateVisual />
      </section>

      {!addingPump && (
        <section className="hero-steps" aria-label="How Connecting Works">
          {EMPTY_STATE_COPY.steps.map(([number, title, description]) => (
            <div className="card" key={number}>
              <h2>{number}</h2>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

function LoadingDashboard({ greeting, firstName }) {
  return (
    <main
      className="main data-main loading-main view-enter"
      id="top"
      aria-busy="true"
      aria-live="polite">
      <span className="visually-hidden">Loading glucose data</span>
      <section
        className="data-section primary-data loading-data"
        aria-label="Loading current glucose and chart">
        <div className="panel-heading">
          <div className="skeleton skeleton-eyebrow" aria-hidden="true"></div>
          <h2 className="dashboard-welcome">
            {greeting}
            {firstName ? `, ${firstName}` : ''}.
          </h2>
        </div>
        <Card className="card-chart">
          <div className="skeleton skeleton-chart" aria-hidden="true"></div>
        </Card>
      </section>

      <section
        className="overview metrics-overview"
        aria-label="Loading glucose summary">
        <div className="metrics-side" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <Card className="metric-item" key={index}>
              <span className="skeleton skeleton-label" />
              <span className="skeleton skeleton-metric" />
              <span className="skeleton skeleton-detail" />
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}

function App() {
  const [glucoseReadings, setGlucoseReadings] = useState(null);
  const [source, setSource] = useState('');
  const [viewMode, setViewMode] = useState('home');
  const [rangeHours, setRangeHours] = useState(6);
  const [now, setNow] = useState(() => new Date());

  const [firstName, setFirstName] = useState(getUserFirstName);
  const [share, setShare] = useState({
    configured: true,
    connected: false,
    loading: true,
    error: '',
  });
  const [treatments, setTreatments] = useState([]);
  const [pump, setPump] = useState({ available: false, connected: false });

  useEffect(() => {
    const timer = setInterval(
      () => setNow(new Date()),
      GLUCOSE_FRESHNESS.refreshIntervalMs,
    );
    return () => clearInterval(timer);
  }, []);

  async function loadDexcomShare({
    preserveExisting = false,
    openDashboard = true,
  } = {}) {
    if (openDashboard)
      setShare((current) => ({ ...current, loading: true, error: '' }));
    try {
      const records = await getDexcomShareReadings(24);
      setGlucoseReadings(records);
      setSource('Dexcom Share');
      if (openDashboard) setViewMode('dashboard');
      setShare((current) => ({ ...current, connected: true, loading: false }));
    } catch (error) {
      if (!preserveExisting) {
        setGlucoseReadings(null);
        setSource('');
        setViewMode('home');
      }
      setShare((current) => ({
        ...current,
        loading: false,
        error: error.message,
      }));
      throw error;
    }
  }

  useEffect(() => {
    getDexcomShareStatus()
      .then((status) => {
        setShare({ ...status, loading: false, error: '' });
        if (status.connected) loadDexcomShare().catch(() => {});
      })
      .catch((error) =>
        setShare({
          configured: false,
          connected: false,
          loading: false,
          error: error.message,
        }),
      );
  }, []);

  useEffect(() => {
    getNightscoutStatus()
      .then((status) =>
        setPump({
          available: Boolean(status.configured),
          connected: Boolean(status.connected),
        }),
      )
      .catch(() => setPump({ available: false, connected: false }));
  }, []);

  useEffect(() => {
    if (!pump.connected) {
      setTreatments([]);
      return undefined;
    }
    let cancelled = false;
    let timer;
    async function refreshTreatments() {
      try {
        const records = await getNightscoutTreatments(rangeHours);
        if (!cancelled) setTreatments(records);
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load Nightscout treatments:', error);
          setTreatments([]);
        }
      } finally {
        if (!cancelled)
          timer = setTimeout(
            refreshTreatments,
            GLUCOSE_FRESHNESS.refreshIntervalMs,
          );
      }
    }
    refreshTreatments();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [rangeHours, pump.connected]);

  // The connection wizard stays open after Dexcom connects, so readings load
  // quietly and the dashboard opens when the user finishes the wizard.
  async function handleShareConnect(name, username, password) {
    await connectDexcomShare(username, password);
    await loadDexcomShare({ openDashboard: false });
    setFirstName(setUserFirstName(name));
  }

  async function handlePumpConnect(siteUrl, token) {
    await connectNightscout(siteUrl, token);
    setPump((current) => ({ ...current, connected: true }));
  }

  async function disconnectPump() {
    await disconnectNightscout();
    setPump((current) => ({ ...current, connected: false }));
  }

  async function clearData() {
    if (isDexcomShareSource(source)) await disconnectDexcomShare();
    setGlucoseReadings(null);
    setSource('');
    setViewMode('home');
    setShare((current) => ({ ...current, connected: false, error: '' }));
  }
  const greeting = getGreeting();
  const isLive = isDexcomShareSource(source);
  const displayReadings = useMemo(() => {
    const readings = glucoseReadings ?? sampleReadings;
    return isLive
      ? readings.filter(
          (reading) =>
            reading.timestamp.toDateString() === now.toDateString() &&
            reading.timestamp <= now,
        )
      : readings;
  }, [glucoseReadings, isLive, now]);
  const summary = useMemo(
    () => summarizeDay(displayReadings),
    [displayReadings],
  );
  const dayParts = useMemo(
    () => summarizeDayParts(displayReadings, now),
    [displayReadings, now],
  );
  const chartEnd = isLive ? now : (displayReadings.at(-1)?.timestamp ?? now);
  const chartData = useMemo(() => {
    const cutoff = chartEnd.getTime() - rangeHours * 60 * 60 * 1000;
    return displayReadings.filter(
      (reading) => reading.timestamp.getTime() >= cutoff,
    );
  }, [displayReadings, chartEnd, rangeHours]);
  const currentValue = summary?.latest.value ?? null;
  const currentGlucoseState =
    currentValue === null ? null : glucoseStateFor(currentValue);

  const glucoseTrend =
    isDexcomShareSource(source) && summary?.latest.trend
      ? DEXCOM_SHARE_TRENDS[summary.latest.trend] || TREND_STYLES.UNKNOWN
      : summary
        ? summary.delta > 1
          ? TREND_STYLES.UP
          : summary.delta > 0.25
            ? TREND_STYLES.UP_GENTLE
            : summary.delta < -1
              ? TREND_STYLES.DOWN
              : summary.delta < -0.25
                ? TREND_STYLES.DOWN_GENTLE
                : TREND_STYLES.FLAT
        : TREND_STYLES.UNKNOWN;
  const latestDate = summary?.latest.timestamp;
  const readingAgeMinutes = latestDate
    ? Math.max(0, Math.floor((now.getTime() - latestDate.getTime()) / 60_000))
    : null;
  const readingIsStale =
    readingAgeMinutes !== null &&
    readingAgeMinutes > GLUCOSE_FRESHNESS.staleAfterMinutes;
  const dateLabel = formatLongDate(chartEnd);
  const isLoading = share.loading && !glucoseReadings;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#top"
          aria-label="Go Home"
          onClick={() => setViewMode('home')}>
          <span className="icon-brand">
            <Icon name="Droplets" size={19} strokeWidth={2.2} />
          </span>
          <span className="name-brand">
            <span className="first-brand">basal</span>
            <span className="last-brand">instinct</span>
          </span>
        </a>
        {source && (
          <div className="top-actions">
            <AccountMenu
              firstName={firstName}
              source={source}
              onClear={clearData}
              pump={isDexcomShareSource(source) ? pump : undefined}
              onAddPump={() => setViewMode('add-pump')}
              onDisconnectPump={disconnectPump}
            />
          </div>
        )}
      </header>

      {isLoading ? (
        <LoadingDashboard greeting={greeting} firstName={firstName} />
      ) : viewMode === 'home' || viewMode === 'add-pump' ? (
        <EmptyState
          key={viewMode}
          addingPump={viewMode === 'add-pump'}
          share={share}
          onShareConnect={handleShareConnect}
          pump={pump}
          onPumpConnect={handlePumpConnect}
          onFinish={() => setViewMode('dashboard')}
          onImport={(data, name) => {
            setGlucoseReadings(data);
            setSource(name);
            setViewMode('dashboard');
          }}
        />
      ) : (
        <main className="main data-main view-enter" id="top">
          <section
            className="data-section primary-data"
            aria-labelledby="glucose-heading">
            <div className="panel-heading">
              <p className="eyebrow">{dateLabel}</p>
              <h2 className="dashboard-welcome">
                {greeting}
                {firstName ? `, ${firstName}` : ''}.
              </h2>
            </div>
            <Card className="card-chart">
              <div className="chart-toolbar">
                <div
                  className={`reading-block${currentGlucoseState ? ` reading-block-${currentGlucoseState.id}` : ''}`}>
                  <h1 className="reading-value" id="glucose-heading">
                    {currentValue?.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER}
                    {currentValue !== null && (
                      <span className="arrow-trend" title={glucoseTrend.label}>
                        <Icon
                          aria-hidden="true"
                          name={glucoseTrend.icon}
                          size={32}
                          strokeWidth={3}
                        />
                      </span>
                    )}
                    <small className="metric-unit">{GLUCOSE_TARGET.unit}</small>
                  </h1>
                  <p className={`updated${readingIsStale ? ' stale' : ''}`}>
                    {latestDate
                      ? `${readingIsStale ? 'Stale reading since' : 'Updated'} ${formatTime(latestDate)}${readingAgeMinutes !== null ? ` (${readingAgeMinutes} min ago)` : ''}`
                      : 'No glucose readings today'}
                  </p>
                </div>
                <div className="chart-controls">
                  <div
                    className="range-switch"
                    role="group"
                    aria-label="Glucose Chart Time Range">
                    {timeRanges.map((hours) => (
                      <button
                        type="button"
                        key={hours}
                        className={rangeHours === hours ? 'active' : ''}
                        onClick={() => setRangeHours(hours)}
                        aria-pressed={rangeHours === hours}>
                        {hours}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <Suspense
                fallback={
                  <div className="chart-wrap skeleton" aria-busy="true">
                    <span className="visually-hidden">
                      Loading glucose chart…
                    </span>
                  </div>
                }>
                <GlucoseChart
                  data={chartData}
                  treatmentData={treatments}
                  rangeHours={rangeHours}
                  endTime={chartEnd}
                />
              </Suspense>
              <div className="glucose-legend" aria-label="Chart Colors">
                <span>
                  <i className="icon-legend success" /> In Range
                </span>
                <span>
                  <i className="icon-legend warning" /> Above{' '}
                  {GLUCOSE_TARGET.high.toFixed(1)}
                </span>
                <span>
                  <i className="icon-legend danger" /> Below{' '}
                  {GLUCOSE_TARGET.low.toFixed(1)}
                </span>
                {treatments.length > 0 && (
                  <>
                    <span>
                      <i className="icon-legend basal" /> Basal
                    </span>
                    <span>
                      <i className="icon-legend temp-basal" /> Temp Basal
                    </span>
                  </>
                )}
              </div>
            </Card>
          </section>

          <section
            className="overview metrics-overview"
            aria-label="Glucose Summary">
            <MetricSummary summary={summary} dayParts={dayParts} />
          </section>
        </main>
      )}

      <footer>
        <span>Built with care, one glucose reading at a time</span>
      </footer>
    </div>
  );
}

export default App;
