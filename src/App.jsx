import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  CONNECTION_HEALTH,
  isDexcomShareSource,
  NIGHTSCOUT_HISTORY,
} from './config/dataSources.js';
import {
  glucoseStateFor,
  GLUCOSE_FRESHNESS,
  GLUCOSE_HISTORY,
  GLUCOSE_TARGET,
  TREND_STYLES,
} from './config/glucose.js';
import {
  INSULIN_BOLUS_EVENT_TYPE,
  INSULIN_ON_BOARD,
  INSULIN_STOP_EVENT_TYPES,
} from './config/insulin.js';
import {
  connectDexcomShare,
  disconnectDexcomShare,
  getDexcomShareReadings,
  getDexcomShareStatus,
} from './lib/dexcomShareApi.js';
import {
  connectNightscout,
  disconnectNightscout,
  getNightscoutPumpStatus,
  getNightscoutReadings,
  getNightscoutStatus,
  getNightscoutTreatments,
  getNightscoutUrgentLow,
} from './lib/nightscoutApi.js';
import {
  mergeGlucoseHistory,
  mergeRecentRecords,
} from './lib/glucoseHistory.js';
import {
  connectionHealth,
  latestTreatmentTime,
} from './lib/connectionHealth.js';
import { formatLongDate } from './lib/dateFormatters.js';
import {
  summarizeDay,
  summarizeDayParts,
  summarizePatterns,
  summarizeHistoryPeriods,
  summarizeRightNow,
  summarizeSteadyDays,
} from './lib/glucoseAnalytics.js';
import { insulinOnBoardRecords } from './lib/insulinOnBoard.js';
import { insulinStops } from './lib/insulinStops.js';
import { averageDailyCarbs, totalCarbs } from './lib/meals.js';
import {
  averageDailyInsulin,
  dailyStretches,
  insulinTotals,
} from './lib/insulinTotals.js';
import {
  clearUserFirstName,
  getGreeting,
  getUserFirstName,
  setUserFirstName,
} from './lib/userContext.js';
import AccountMenu from './components/AccountMenu.jsx';
import { ROUTES, showPath } from './lib/routes.js';
import Topbar from './components/Topbar.jsx';
import Button from './components/Button.jsx';
import Card, { CardHeader } from './components/Card.jsx';
import DataImport from './components/DataImport.jsx';
import Footer from './components/Footer.jsx';
import HeroVisual from './components/HeroVisual.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import Icon from './components/Icon.jsx';
import InsulinOnBoard from './components/InsulinOnBoard.jsx';
import MetricSummary from './components/MetricSummary.jsx';
import PatternsCard from './components/PatternsCard.jsx';
import { getProfileHistory } from './lib/nightscoutProfile.js';
import {
  settingsHistory,
  summarizeSettingsOutcome,
} from './lib/pumpSettings.js';
import RightNow from './components/RightNow.jsx';
import SteadyDays from './components/SteadyDays.jsx';
import SummarySkeleton from './components/SummarySkeleton.jsx';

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

const DEXCOM_SHARE_TRENDS = Object.freeze({
  DoubleUp: TREND_STYLES.UP_FAST,
  SingleUp: TREND_STYLES.UP,
  FortyFiveUp: TREND_STYLES.UP_GENTLE,
  Flat: TREND_STYLES.FLAT,
  FortyFiveDown: TREND_STYLES.DOWN_GENTLE,
  SingleDown: TREND_STYLES.DOWN,
  DoubleDown: TREND_STYLES.DOWN_FAST,
});

const CHART_COPY = Object.freeze({
  heading: (hours) => (hours === 1 ? 'Last Hour' : `Last ${hours} Hours`),
});

const CONNECTION_ERRORS = Object.freeze({
  dexcomSignIn: 'Dexcom sign-in stopped working, reconnect to resume',
  dexcomUnreachable: 'Can’t reach Dexcom, retrying every minute',
  pumpUnreachable: 'Can’t reach Nightscout, check that it’s running',
});

function dexcomErrorMessage(error) {
  return error.status === 401
    ? CONNECTION_ERRORS.dexcomSignIn
    : CONNECTION_ERRORS.dexcomUnreachable;
}

const ADD_PUMP_COPY = Object.freeze({
  heading: 'Bring in your pump.',
  initialStep: 'pump',
});

const RECONNECT_COPY = Object.freeze({
  heading: 'Reconnect your Dexcom.',
  initialStep: 'glucose',
});

const HEADER_COPY = Object.freeze({
  connect: 'Connect Dexcom',
});

const EMPTY_STATE_COPY = Object.freeze({
  // A lead-in and a payoff, each starting its own line
  heading: ['Let’s make sense of', 'your glucose together.'],
  subhead:
    'Check your current trend and see how morning, afternoon, and evening are shaping up.',
  point: {
    icon: 'Lock',
    text: 'Your info is encrypted and stays on this computer',
  },
});

const EMPTY_STATE_MODES = Object.freeze({
  home: EMPTY_STATE_COPY,
  'add-pump': ADD_PUMP_COPY,
  reconnect: RECONNECT_COPY,
});

function HeadingText({ heading }) {
  if (!Array.isArray(heading)) return heading;
  // A light lead-in, then the payoff on its own line
  const [lead, payoff] = heading;
  return (
    <>
      {lead}
      <br />
      <strong>{payoff}</strong>
    </>
  );
}

// The hero swaps between its intro (heading and Connect Dexcom) and the
// wizard. Each side slides out before the other slides in, so the layout
// never jumps; the heading stays in the page outline while hidden.
const HERO_ANIMATIONS = Object.freeze({
  introLeave: 'hero-intro-leave',
  wizardLeave: 'hero-wizard-leave',
  // Finishes the swap if an animation never ends, such as in a background tab.
  fallbackMs: 600,
});

function EmptyState({
  mode = 'home',
  onFinish,
  connectRequest = 0,
  onWizardOpenChange,
  ...dataImportProps
}) {
  const copy = EMPTY_STATE_MODES[mode];
  const [phase, setPhase] = useState(copy.initialStep ? 'wizard' : 'intro');
  const [introReturned, setIntroReturned] = useState(false);
  const wizardOpen = phase === 'wizard' || phase === 'wizard-out';

  // The header's Connect Dexcom opens the same wizard as the hero button.
  // Adjusted during render, React's pattern for responding to a prop change.
  const [seenConnectRequest, setSeenConnectRequest] = useState(connectRequest);
  if (connectRequest !== seenConnectRequest) {
    setSeenConnectRequest(connectRequest);
    if (phase === 'intro') setPhase('intro-out');
  }

  useEffect(() => {
    onWizardOpenChange?.(phase !== 'intro');
  }, [phase, onWizardOpenChange]);

  function finishSwap(fromPhase) {
    setPhase((current) => {
      if (current !== fromPhase) return current;
      if (fromPhase === 'wizard-out') setIntroReturned(true);
      return fromPhase === 'intro-out' ? 'wizard' : 'intro';
    });
  }

  useEffect(() => {
    if (phase !== 'intro-out' && phase !== 'wizard-out') return undefined;
    const timer = setTimeout(
      () => finishSwap(phase),
      HERO_ANIMATIONS.fallbackMs,
    );
    return () => clearTimeout(timer);
  }, [phase]);

  // Scrolls back to the hero, where the wizard opens.
  function openWizardFromBelow() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    if (phase === 'intro') setPhase('intro-out');
  }

  function handleAnimationEnd(event) {
    if (event.animationName === HERO_ANIMATIONS.introLeave)
      finishSwap('intro-out');
    if (event.animationName === HERO_ANIMATIONS.wizardLeave)
      finishSwap('wizard-out');
  }

  return (
    <main className="main page-fit hero-main view-enter" id="top">
      <section className="hero-layout" aria-labelledby="hero-heading">
        <div
          className="hero-copy"
          data-phase={phase}
          data-returned={introReturned || undefined}
          onAnimationEnd={handleAnimationEnd}>
          <h1
            id="hero-heading"
            className={wizardOpen ? 'visually-hidden' : undefined}>
            <HeadingText heading={copy.heading} />
          </h1>
          {copy.subhead && !wizardOpen && (
            <p className="hero-subhead">{copy.subhead}</p>
          )}
          <DataImport
            empty
            initialStep={copy.initialStep}
            wizardOpen={wizardOpen}
            onWizardOpen={() => setPhase('intro-out')}
            onWizardCancel={
              copy.initialStep ? onFinish : () => setPhase('wizard-out')
            }
            onFinish={onFinish}
            {...dataImportProps}
          />
          {copy.point && !wizardOpen && (
            <p className="hero-point">
              <span className="icon-hero-point" aria-hidden="true">
                <Icon name={copy.point.icon} size={16} />
              </span>
              {copy.point.text}
            </p>
          )}
        </div>
        <HeroVisual />
      </section>
      {mode === 'home' && <HowItWorks onGetStarted={openWizardFromBelow} />}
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
          <h1>
            {greeting}
            {firstName && (
              <>
                , <strong>{firstName}</strong>
              </>
            )}
          </h1>
        </div>
        <div className="dashboard-cards">
          <Card className="card-chart">
            <div className="skeleton skeleton-chart" aria-hidden="true"></div>
          </Card>
          <Card className="card-now" aria-hidden="true">
            <SummarySkeleton />
          </Card>
          <Card className="card-steady" aria-hidden="true">
            <SummarySkeleton />
          </Card>
          <Card className="card-today" aria-hidden="true">
            <div className="card-today-body">
              <SummarySkeleton />
            </div>
          </Card>
          <Card className="card-patterns" aria-hidden="true">
            <SummarySkeleton />
          </Card>
        </div>
      </section>
    </main>
  );
}

function App() {
  const [glucoseReadings, setGlucoseReadings] = useState(null);
  const [source, setSource] = useState('');
  const [viewMode, setViewMode] = useState('home');
  const [connectRequest, setConnectRequest] = useState(0);
  const [heroWizardOpen, setHeroWizardOpen] = useState(false);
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
  // null until the first load finishes
  const [pumpInsulinOnBoard, setPumpInsulinOnBoard] = useState(null);
  const [pump, setPump] = useState({ available: false, connected: false });
  const [pumpError, setPumpError] = useState('');
  // The basal panel collapses while Nightscout is disconnected or unreachable.
  const showInsulin = pump.connected && !pumpError;
  const [dexcomError, setDexcomError] = useState('');
  // Nightscout glucose history, held in memory only (never persisted).
  const [historyReadings, setHistoryReadings] = useState(null);
  const [historyBoluses, setHistoryBoluses] = useState([]);
  const [historyPumpStatus, setHistoryPumpStatus] = useState([]);
  const [historyStopEvents, setHistoryStopEvents] = useState([]);
  const [historyStart, setHistoryStart] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [historyError, setHistoryError] = useState(false);
  const [urgentLow, setUrgentLow] = useState(null);

  // Signed-in views (the dashboard, Add Pump, Reconnect) show /dashboard; the
  // home view shows /. Wait for the first connection check, so a reload on
  // /dashboard doesn't flip to / first.
  useEffect(() => {
    if (share.loading && !glucoseReadings) return;
    showPath(viewMode === 'home' ? ROUTES.home : ROUTES.dashboard);
  }, [viewMode, share.loading, glucoseReadings]);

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
      setDexcomError('');
      setShare((current) => ({
        ...current,
        connected: true,
        loading: false,
        error: '',
      }));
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

  function retryDexcom() {
    loadDexcomShare({ preserveExisting: true, openDashboard: false }).catch(
      (error) => setDexcomError(dexcomErrorMessage(error)),
    );
  }

  // Keep live readings current. A rejected sign-in stops polling, because the
  // server would otherwise retry the Dexcom login every minute.
  // Other failures keep retrying on the next poll.
  const sourceIsLive = isDexcomShareSource(source);
  const signInFailed = dexcomError === CONNECTION_ERRORS.dexcomSignIn;
  useEffect(() => {
    if (!sourceIsLive || !share.connected || signInFailed) return undefined;
    const timer = setInterval(() => {
      loadDexcomShare({ preserveExisting: true, openDashboard: false }).catch(
        (error) => setDexcomError(dexcomErrorMessage(error)),
      );
    }, GLUCOSE_FRESHNESS.refreshIntervalMs);
    return () => clearInterval(timer);
  }, [sourceIsLive, share.connected, signInFailed]);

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
      setUrgentLow(null);
      return undefined;
    }
    let cancelled = false;
    getNightscoutUrgentLow()
      .then((value) => !cancelled && setUrgentLow(value))
      .catch((error) => {
        console.error('Failed to load Nightscout thresholds:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [pump.connected]);

  useEffect(() => {
    if (!pump.connected) {
      setTreatments([]);
      setPumpInsulinOnBoard(null);
      return undefined;
    }
    let cancelled = false;
    let timer;
    async function refreshTreatments() {
      try {
        // Fetch at least the stale window so short chart ranges can still
        // tell whether pump data is merely an hour old or truly stale.
        const [records, onBoard] = await Promise.all([
          getNightscoutTreatments(
            Math.max(rangeHours, CONNECTION_HEALTH.pumpStaleAfterMinutes / 60),
          ),
          getNightscoutPumpStatus(INSULIN_ON_BOARD.historyHours),
        ]);
        if (!cancelled) {
          setTreatments(records);
          setPumpInsulinOnBoard(onBoard);
          setPumpError('');
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load Nightscout treatments:', error);
          setTreatments([]);
          setPumpInsulinOnBoard([]);
          setPumpError(CONNECTION_ERRORS.pumpUnreachable);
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

  // Pump profiles, for the outcome of the latest settings change
  useEffect(() => {
    if (!pump.connected) {
      setProfiles([]);
      return undefined;
    }
    let cancelled = false;
    getProfileHistory().then((records) => {
      if (!cancelled) setProfiles(records);
    });
    return () => {
      cancelled = true;
    };
  }, [pump.connected]);

  useEffect(() => {
    if (!pump.connected) {
      setHistoryReadings(null);
      setHistoryBoluses([]);
      setHistoryPumpStatus([]);
      setHistoryStopEvents([]);
      setHistoryStart(null);
      setHistoryError(false);
      return undefined;
    }
    let cancelled = false;
    let timer;
    // A full reload of every period, then only the last few hours until the
    // next full reload is due (NIGHTSCOUT_HISTORY.overlapHours).
    let fullLoadedAt = 0;
    const fullHours = Math.max(...GLUCOSE_HISTORY.periods) * 24;
    async function refreshHistory() {
      try {
        const startedAt = Date.now();
        const full =
          startedAt - fullLoadedAt >= NIGHTSCOUT_HISTORY.fullReloadIntervalMs;
        const hours = full ? fullHours : NIGHTSCOUT_HISTORY.overlapHours;
        const [
          { records, hasEarlierReadings },
          boluses,
          pumpStatus,
          suspensions,
          resumes,
        ] = await Promise.all([
          getNightscoutReadings(hours),
          getNightscoutTreatments(hours, INSULIN_BOLUS_EVENT_TYPE),
          getNightscoutPumpStatus(hours),
          getNightscoutTreatments(hours, INSULIN_STOP_EVENT_TYPES.suspension),
          getNightscoutTreatments(hours, INSULIN_STOP_EVENT_TYPES.resume),
        ]);
        const stopEvents = [...suspensions, ...resumes];
        if (cancelled) return;
        if (full) {
          fullLoadedAt = startedAt;
          setHistoryReadings(records);
          setHistoryBoluses(boluses);
          setHistoryPumpStatus(pumpStatus);
          setHistoryStopEvents(stopEvents);
          // Earlier readings mean history reaches past every period.
          setHistoryStart(
            hasEarlierReadings ? new Date(0) : (records[0]?.timestamp ?? null),
          );
        } else {
          const oldest = startedAt - fullHours * 60 * 60 * 1000;
          setHistoryReadings((held) =>
            mergeRecentRecords(held ?? [], records, {
              keyOf: (reading) => reading.timestamp.getTime(),
              timeOf: (reading) => reading.timestamp.getTime(),
              oldest,
            }),
          );
          setHistoryBoluses((held) =>
            mergeRecentRecords(held, boluses, {
              keyOf: (bolus) => bolus._id ?? bolus.created_at,
              timeOf: (bolus) => Date.parse(bolus.created_at),
              oldest,
            }),
          );
          setHistoryPumpStatus((held) =>
            mergeRecentRecords(held, pumpStatus, {
              keyOf: (status) => status.created_at,
              timeOf: (status) => Date.parse(status.created_at),
              oldest,
            }),
          );
          setHistoryStopEvents((held) =>
            mergeRecentRecords(held, stopEvents, {
              keyOf: (event) => `${event.eventType} ${event.created_at}`,
              timeOf: (event) => Date.parse(event.created_at),
              oldest,
            }),
          );
        }
        setHistoryError(false);
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load Nightscout glucose history:', error);
          setHistoryError(true);
        }
      } finally {
        if (!cancelled)
          timer = setTimeout(
            refreshHistory,
            NIGHTSCOUT_HISTORY.refreshIntervalMs,
          );
      }
    }
    refreshHistory();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pump.connected]);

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
    setPumpError('');
  }

  async function disconnectDexcom() {
    await disconnectDexcomShare();
    resetGlucoseData();
  }

  function resetGlucoseData() {
    setGlucoseReadings(null);
    setSource('');
    setViewMode('home');
    setShare((current) => ({ ...current, connected: false, error: '' }));
    setDexcomError('');
  }

  // Signing out forgets every connection and the stored first name.
  async function signOut() {
    await Promise.all([
      pump.connected ? disconnectNightscout() : null,
      isDexcomShareSource(source) ? disconnectDexcomShare() : null,
    ]);
    setPump((current) => ({ ...current, connected: false }));
    setPumpError('');
    clearUserFirstName();
    setFirstName(getUserFirstName());
    resetGlucoseData();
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
  // The current reading comes from every reading, not just today's, so the
  // last pre-midnight value still shows (as stale once it ages) after 00:00.
  const readingsSoFar = useMemo(() => {
    const readings = glucoseReadings ?? sampleReadings;
    return isLive
      ? readings.filter((reading) => reading.timestamp <= now)
      : readings;
  }, [glucoseReadings, isLive, now]);
  const latestReading = readingsSoFar.at(-1);
  const rightNow = useMemo(
    () => summarizeRightNow(readingsSoFar, { urgentLow }),
    [readingsSoFar, urgentLow],
  );
  const dayParts = useMemo(
    () => summarizeDayParts(displayReadings, now),
    [displayReadings, now],
  );
  const chartEnd = isLive ? now : (displayReadings.at(-1)?.timestamp ?? now);
  // The chart spans its full range, across midnight, unlike today's summary.
  const chartData = useMemo(() => {
    const cutoff = chartEnd.getTime() - rangeHours * 60 * 60 * 1000;
    const readings = isLive
      ? (glucoseReadings ?? []).filter((reading) => reading.timestamp <= now)
      : displayReadings;
    return readings.filter((reading) => reading.timestamp.getTime() >= cutoff);
  }, [isLive, glucoseReadings, now, displayReadings, chartEnd, rangeHours]);
  const currentValue = latestReading?.value ?? null;
  const currentGlucoseState =
    currentValue === null ? null : glucoseStateFor(currentValue, { urgentLow });

  const glucoseTrend =
    isDexcomShareSource(source) && latestReading?.trend
      ? DEXCOM_SHARE_TRENDS[latestReading.trend] || TREND_STYLES.UNKNOWN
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
  const latestDate = latestReading?.timestamp;
  const readingAgeMinutes = latestDate
    ? Math.max(0, Math.floor((now.getTime() - latestDate.getTime()) / 60_000))
    : null;
  const readingIsStale =
    readingAgeMinutes !== null &&
    readingAgeMinutes > GLUCOSE_FRESHNESS.staleAfterMinutes;
  const dateLabel = formatLongDate(chartEnd);
  const dexcomHealth = isLive
    ? connectionHealth({
        connected: share.connected,
        error: dexcomError,
        lastDataAt: glucoseReadings?.at(-1)?.timestamp ?? null,
        now,
        staleAfterMinutes: GLUCOSE_FRESHNESS.staleAfterMinutes,
      })
    : null;
  const pumpHealth = connectionHealth({
    connected: pump.connected,
    error: pumpError,
    lastDataAt: latestTreatmentTime(treatments, now),
    now,
    staleAfterMinutes: CONNECTION_HEALTH.pumpStaleAfterMinutes,
  });
  const onBoardRecords = useMemo(
    () => insulinOnBoardRecords(pumpInsulinOnBoard ?? [], treatments),
    [pumpInsulinOnBoard, treatments],
  );
  // The newest value the pump recorded, left out once it is stale
  const latestOnBoard = onBoardRecords.at(-1);
  const onBoardAge = latestOnBoard
    ? Math.max(Math.floor((now - latestOnBoard.time) / 60_000), 0)
    : null;
  const insulinOnBoard = !pump.connected
    ? null
    : !pumpInsulinOnBoard
      ? { loading: true }
      : {
          ageMinutes: onBoardAge,
          units:
            onBoardAge !== null &&
            onBoardAge <= CONNECTION_HEALTH.pumpStaleAfterMinutes
              ? latestOnBoard.units
              : null,
        };
  const isLoading = share.loading && !glucoseReadings;
  // Dexcom Share covers the last 24 hours; Nightscout fills in the rest.
  // History periods are offered whenever readings are live, so the card
  // shows what it can do even before Nightscout is connected.
  const historyState = !isLive
    ? null
    : !pump.connected
      ? 'not-connected'
      : historyReadings
        ? 'ready'
        : historyError
          ? 'error'
          : 'loading';
  const mergedHistory = useMemo(
    () =>
      historyState === 'ready'
        ? mergeGlucoseHistory(historyReadings, glucoseReadings ?? [])
        : null,
    [historyState, historyReadings, glucoseReadings],
  );
  // Computed once for all periods: pump records are numerous.
  const historyStretches = useMemo(
    () =>
      historyState === 'ready'
        ? dailyStretches(
            historyPumpStatus,
            historyBoluses,
            now.getTime(),
            Math.max(...GLUCOSE_HISTORY.periods),
          )
        : null,
    [historyState, historyPumpStatus, historyBoluses, now],
  );
  const averageInsulin = useMemo(
    () =>
      historyStretches &&
      averageDailyInsulin(historyStretches, GLUCOSE_HISTORY.periods),
    [historyStretches],
  );
  const history = useMemo(
    () =>
      historyState && {
        state: historyState,
        periods: mergedHistory
          ? summarizeHistoryPeriods(mergedHistory, now, historyStart).map(
              (period) =>
                period.summary
                  ? {
                      ...period,
                      summary: {
                        ...period.summary,
                        averageCarbs: averageDailyCarbs(
                          historyBoluses,
                          historyStretches,
                          period.days,
                        ),
                        averageInsulin:
                          averageInsulin?.get(period.days) ?? null,
                      },
                    }
                  : period,
            )
          : [],
      },
    [
      historyState,
      mergedHistory,
      historyStart,
      historyBoluses,
      historyStretches,
      averageInsulin,
      now,
    ],
  );
  // Today's carbs come from the same bolus records, once they are loaded.
  const todayCarbs = useMemo(() => {
    if (historyState !== 'ready') return null;
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    return totalCarbs(historyBoluses, midnight.getTime(), now.getTime());
  }, [historyState, historyBoluses, now]);
  const todayInsulin = useMemo(() => {
    if (historyState !== 'ready') return null;
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    return insulinTotals(
      historyPumpStatus,
      historyBoluses,
      midnight.getTime(),
      now.getTime(),
    );
  }, [historyState, historyPumpStatus, historyBoluses, now]);
  // Pump data reaches Nightscout late, so the Patterns card judges nothing after
  // the newest pump event of either feed.
  const pumpSyncedAt = useMemo(
    () => latestTreatmentTime([...treatments, ...historyBoluses], now),
    [treatments, historyBoluses, now],
  );
  const pumpSettings = useMemo(() => settingsHistory(profiles), [profiles]);
  const patterns = useMemo(
    () =>
      mergedHistory
        ? summarizePatterns(mergedHistory, historyBoluses, {
            now,
            pumpSyncedAt,
            stops: insulinStops(historyStopEvents),
            settings: pumpSettings,
          })
        : null,
    [
      mergedHistory,
      historyBoluses,
      historyStopEvents,
      now,
      pumpSyncedAt,
      pumpSettings,
    ],
  );
  const settingsOutcome = useMemo(
    () =>
      mergedHistory
        ? summarizeSettingsOutcome(pumpSettings, mergedHistory, {
            now,
            historyStart,
          })
        : null,
    [pumpSettings, mergedHistory, now, historyStart],
  );
  // Whole days before today: live history when Nightscout has it, otherwise
  // whatever readings the dashboard holds.
  const steadyDays = useMemo(
    () =>
      summarizeSteadyDays(
        mergedHistory ?? glucoseReadings ?? sampleReadings,
        chartEnd,
      ),
    [mergedHistory, glucoseReadings, chartEnd],
  );

  return (
    <div className="app-shell">
      <Topbar homeHref="#top" onHome={() => setViewMode('home')}>
        {!isLoading && !source && viewMode === 'home' && !heroWizardOpen && (
          <Button
            variant="secondary"
            size="sm"
            className="topbar-connect"
            onClick={() => setConnectRequest((count) => count + 1)}>
            {HEADER_COPY.connect}
          </Button>
        )}
        {source && (
          <AccountMenu
            firstName={firstName}
            dexcomHealth={dexcomHealth}
            pumpHealth={pumpHealth}
            pump={isLive ? pump : undefined}
            onAddPump={() => setViewMode('add-pump')}
            onDisconnectDexcom={disconnectDexcom}
            onDisconnectPump={disconnectPump}
            onSignOut={signOut}
          />
        )}
      </Topbar>

      {isLoading ? (
        <LoadingDashboard greeting={greeting} firstName={firstName} />
      ) : viewMode in EMPTY_STATE_MODES ? (
        <EmptyState
          key={viewMode}
          mode={viewMode}
          connectRequest={connectRequest}
          onWizardOpenChange={setHeroWizardOpen}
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
              <h1>
                {greeting}
                {firstName && (
                  <>
                    , <strong>{firstName}</strong>
                  </>
                )}
              </h1>
            </div>
            <div className="dashboard-cards">
              <RightNow
                value={currentValue}
                state={currentGlucoseState}
                trend={glucoseTrend}
                updatedAt={latestDate}
                ageMinutes={readingAgeMinutes}
                isStale={readingIsStale}
                details={rightNow}
                onReconnect={
                  isLive && dexcomError
                    ? signInFailed
                      ? () => setViewMode('reconnect')
                      : retryDexcom
                    : undefined
                }
              />
              <Card className="card-chart">
                <CardHeader
                  icon="ChartSpline"
                  title={CHART_COPY.heading(rangeHours)}>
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
                </CardHeader>
                <Suspense
                  fallback={
                    <div
                      className={`chart-wrap skeleton${showInsulin ? '' : ' chart-wrap-glucose-only'}`}
                      aria-busy="true">
                      <span className="visually-hidden">
                        Loading glucose chart…
                      </span>
                    </div>
                  }>
                  <GlucoseChart
                    data={chartData}
                    treatmentData={treatments}
                    insulinOnBoard={onBoardRecords}
                    showInsulin={showInsulin}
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
                        <i className="icon-legend basal-temp" /> Temp Basal
                      </span>
                    </>
                  )}
                </div>
                {isLive && insulinOnBoard && (
                  <InsulinOnBoard {...insulinOnBoard} />
                )}
              </Card>
              <SteadyDays
                steadyDays={steadyDays}
                onConnect={
                  historyState === 'not-connected'
                    ? () => setViewMode('add-pump')
                    : undefined
                }
              />
              <MetricSummary
                summary={summary}
                dayParts={dayParts}
                carbs={todayCarbs}
                insulin={todayInsulin}
                history={history}
                onConnectHistory={() => setViewMode('add-pump')}
              />
              {historyState && (
                <PatternsCard
                  state={historyState}
                  patterns={patterns}
                  settingsOutcome={settingsOutcome}
                  now={now}
                  onConnect={() => setViewMode('add-pump')}
                />
              )}
            </div>
          </section>
        </main>
      )}

      <Footer />
    </div>
  );
}

export default App;
