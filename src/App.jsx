import {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Droplets,
  Moon,
  Star,
  SunMedium,
  UserRound,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { DATA_SOURCE_FEATURES } from './config/dataSources.js'
import { glucoseStateFor, GLUCOSE_FRESHNESS, GLUCOSE_TARGET } from './config/glucose.js'
import { AVATAR_BACKGROUND } from './config/avatar.js'
import {
  connectDexcomShare,
  disconnectDexcomShare,
  getDexcomShareReadings,
  getDexcomShareStatus,
} from './lib/dexcomShareApi.js'
import { formatLongDate, formatTime } from './lib/dateFormatters.js'
import { parseDexcomClarity } from './lib/dexcomClarity.js'
import { summarizeDay, summarizeDayParts } from './lib/glucoseAnalytics.js'
import { getGreeting, getUserFirstName, setUserFirstName } from './lib/userContext.js'
import Card from './components/Card.jsx'

const GlucoseChart = lazy(() => import('./components/GlucoseChart.jsx'))

const sampleEndTime = new Date()
sampleEndTime.setSeconds(0, 0)
sampleEndTime.setMinutes(Math.floor(sampleEndTime.getMinutes() / 5) * 5)

const sampleReadings = Array.from({ length: 289 }, (_, index) => {
  const hour = index / 12
  const overnightDip = 3.05 * Math.exp(-Math.pow(hour - 3.8, 2) / 0.72)
  const breakfastRise = 5.1 * Math.exp(-Math.pow(hour - 8.4, 2) / 0.78)
  const afternoonRise = 4.3 * Math.exp(-Math.pow(hour - 15.5, 2) / 1.15)
  const gentleRhythm = 0.45 * Math.sin(hour * 1.15) + 0.22 * Math.sin(hour * 3.1)
  const value = Math.max(2.8, Math.min(15.5, 6.6 + gentleRhythm + breakfastRise + afternoonRise - overnightDip))

  return {
    timestamp: new Date(sampleEndTime.getTime() - (288 - index) * 5 * 60 * 1000),
    value: Number(value.toFixed(1)),
  }
})

const timeRanges = [1, 3, 6, 12, 24]
const isDexcomShareSource = (source) => source?.startsWith('Dexcom Share')

const TREND_STYLES = Object.freeze({
  UP_FAST: { label: 'Rising Quickly', Icon: ArrowUp },
  UP: { label: 'Rising', Icon: ArrowUp },
  UP_GENTLE: { label: 'Rising Gently', Icon: ArrowUpRight },
  FLAT: { label: 'Steady', Icon: ArrowRight },
  DOWN_GENTLE: { label: 'Falling Gently', Icon: ArrowDownRight },
  DOWN: { label: 'Falling', Icon: ArrowDown },
  DOWN_FAST: { label: 'Falling Quickly', Icon: ArrowDown },
  UNKNOWN: { label: 'n/a', Icon: ArrowRight },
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

const DAY_PART_ICONS = Object.freeze({
  morning: SunMedium,
  afternoon: SunMedium,
  evening: Moon,
})

function DataImport({ onImport, share, onShareConnect, empty = false }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')
  const [showShare, setShowShare] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  async function handleFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    try {
      onImport(parseDexcomClarity(await file.text()), file.name)
    } catch (importError) {
      setError(importError.message)
    } finally {
      event.target.value = ''
    }
  }

  async function handleShare(event) {
    event.preventDefault()
    setError('')
    try {
      await onShareConnect(firstName, username, password)
      setPassword('')
      setShowShare(false)
    } catch (connectError) {
      setError(connectError.message)
    }
  }

  return (
    <div className={`import-area${empty ? ' hero-import' : ''}`}>
      <input ref={inputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={handleFile} />
      <>
        {(!showShare || DATA_SOURCE_FEATURES.clarityCsvImport) && <div className="data-actions">
          {!showShare && <button type="button" className={`button ${empty ? 'button-primary' : 'button-secondary'}`} onClick={() => setShowShare(true)} disabled={share.loading || !share.configured} aria-expanded={showShare}>
            <Droplets size={17} /> Connect Dexcom {empty && <ArrowRight size={16} />}
          </button>}
          {DATA_SOURCE_FEATURES.clarityCsvImport && (
            <button type="button" className="button button-secondary" onClick={() => inputRef.current?.click()}>
              Import CSV
            </button>
          )}
        </div>}
        {showShare && (
          <form className="card form-login" onSubmit={handleShare}>
            <label className="form-login-username">
              <span>First Name</span>
              <input required maxLength={50} value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" />
            </label>
            <label>
              <span>Dexcom Username or Email</span>
              <input required value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
            </label>
            <label>
              <span>Dexcom Password</span>
              <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
            </label>
            <button className="button button-primary" type="submit" disabled={share.loading}>
              <Droplets size={17} /> Connect Dexcom {empty && <ArrowRight size={16} />}
            </button>
          </form>
        )}
      </>
      {!share.configured && <p className="import-error">Add <code>BASAL_INSTINCT_SESSION_SECRET</code> to enable secure live connections.</p>}
      {share.error && <p className="import-error" role="alert">{share.error}</p>}
      {error && <p className="import-error" role="alert">{error}</p>}
    </div>
  )
}

const EMPTY_STATE_COPY = Object.freeze({
  eyebrow: 'A fresh beginning',
  heading: 'Your glucose story starts here.',
  steps: [
    ['01', 'Know it\'s safe', 'Link your Dexcom in seconds. Your data stays yours, never stored, never at risk.'],
    ['02', 'Know it\'s now', 'New readings land instantly, so you always know where you stand.'],
    ['03', 'Know what\'s coming', 'Smart forecasting flags a high or low before it hits, so you can act early.'],
  ],
})

const EMPTY_STATE_SCENES = Object.freeze([
  {
    id: 'out-and-about',
    src: '/assets/xtina-out-and-about.png',
    alt: 'Xtina wearing a continuous glucose monitor and carrying a water bottle',
  },
  {
    id: 'slow-morning',
    src: '/assets/xtina-slow-morning.png',
    alt: 'Xtina relaxing in a chair with coffee, wearing a continuous glucose monitor and insulin pump',
  },
  {
    id: 'puppy-pause',
    src: '/assets/xtina-puppy-pause.png',
    alt: 'Xtina holding a small dog while wearing a continuous glucose monitor and insulin pump',
  },
])

const EMPTY_STATE_SCENE_DURATION_MS = 4000

function normalizeOklchColor(color) {
  const number = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+))'
  const match = color.match(new RegExp(`^oklch\\(\\s*${number}(%?)\\s+${number}\\s+${number}(?:deg)?(?:\\s*\\/\\s*${number}(%?))?\\s*\\)$`, 'i'))
  if (!match) return color.toLowerCase()

  const format = (value) => Number(Number(value).toFixed(4)).toString()
  const lightness = match[2] ? Number(match[1]) : Number(match[1]) * 100
  const hue = ((Number(match[4]) % 360) + 360) % 360
  const alpha = match[5] === undefined ? 1 : Number(match[5]) / (match[6] ? 100 : 1)

  return `oklch(${format(lightness)}% ${format(match[3])} ${format(hue)}${alpha < 1 ? ` / ${format(alpha)}` : ''})`
}

const COLOR_FAMILIES = Object.freeze(['Neutrals', 'Reds & Roses', 'Oranges & Yellows', 'Greens', 'Teals', 'Blues', 'Purples'])

function oklchDetails(color) {
  const match = color.match(/^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/)
  if (!match) return { lightness: 97, chroma: 0, hue: 0, alpha: 1 }
  return { lightness: Number(match[1]), chroma: Number(match[2]), hue: Number(match[3]), alpha: Number(match[4] ?? 1) }
}

function colorFamily({ chroma, hue }) {
  if (chroma < 0.04) return 0
  if (hue < 45 || hue >= 340) return 1
  if (hue < 110) return 2
  if (hue < 165) return 3
  if (hue < 210) return 4
  if (hue < 270) return 5
  return 6
}

function oklchToHex(color) {
  if (color.startsWith('#')) return color.toUpperCase()
  const { lightness, chroma, hue, alpha } = oklchDetails(color)
  const radians = hue * Math.PI / 180
  const a = chroma * Math.cos(radians)
  const b = chroma * Math.sin(radians)
  const l = Math.pow(lightness / 100 + 0.3963377774 * a + 0.2158037573 * b, 3)
  const m = Math.pow(lightness / 100 - 0.1055613458 * a - 0.0638541728 * b, 3)
  const s = Math.pow(lightness / 100 - 0.0894841775 * a - 1.291485548 * b, 3)
  const linearRgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  const channels = linearRgb.map((channel) => {
    const encoded = channel <= 0.0031308 ? 12.92 * channel : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055
    return Math.round(Math.max(0, Math.min(1, encoded)) * 255)
  })
  if (alpha < 1) channels.push(Math.round(alpha * 255))
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

function collectStylesheetColors() {
  const colors = new Set()
  const colorPattern = /oklch\([^)]*\)/g

  function inspectRules(rules) {
    for (const rule of rules) {
      for (const color of rule.cssText.match(colorPattern) ?? []) colors.add(normalizeOklchColor(color))
      if (rule.cssRules) inspectRules(rule.cssRules)
    }
  }

  for (const stylesheet of document.styleSheets) {
    try {
      inspectRules(stylesheet.cssRules)
    } catch {
      // Cross-origin stylesheets cannot be inspected and are not part of this app palette.
    }
  }

  const themeColor = document.querySelector('meta[name="theme-color"]')?.content
  if (themeColor) colors.add(themeColor.toLowerCase())
  return [...colors]
}

function ColorAudit({ onViewData }) {
  const colors = useMemo(() => collectStylesheetColors(), [])
  const families = useMemo(() => {
    const swatches = colors
      .map((color) => ({ color, hex: oklchToHex(color), ...oklchDetails(color) }))
      .sort((first, second) => colorFamily(first) - colorFamily(second) || second.lightness - first.lightness || first.hue - second.hue)
      .map((swatch, index) => ({ ...swatch, number: index + 1 }))

    return COLOR_FAMILIES.map((label, family) => ({ label, swatches: swatches.filter((swatch) => colorFamily(swatch) === family) }))
      .filter(({ swatches: familySwatches }) => familySwatches.length)
  }, [colors])

  return (
    <section className="color-audit" aria-labelledby="color-audit-heading">
      <div className="color-audit-heading">
        <div>
          <p className="eyebrow">Palette audit</p>
          <h2 id="color-audit-heading">All {colors.length} authored colors</h2>
        </div>
        <div className="color-audit-actions">
          <button type="button" onClick={onViewData}>View Data</button>
        </div>
      </div>
      <div className="color-audit-families">
        {families.map(({ label, swatches }) => (
          <section className="color-audit-family" key={label} aria-label={label}>
            <h3>{label} <span>{swatches.length}</span></h3>
            <ol className="color-audit-swatches">
              {swatches.map(({ color, hex, number }) => (
                <li key={color}>
                  <span
                    className="color-audit-swatch"
                    style={{ backgroundColor: color }}
                    title={`${number}. ${hex} · ${color}`}
                    role="img"
                    aria-label={`Color ${number}: ${hex}, ${color}`}
                  />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </section>
  )
}

function EmptyStateVisual() {
  const [activeScene, setActiveScene] = useState(EMPTY_STATE_SCENES[0].id)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) return undefined

    const sceneTimer = window.setInterval(() => {
      setActiveScene((currentScene) => {
        const currentIndex = EMPTY_STATE_SCENES.findIndex((scene) => scene.id === currentScene)
        return EMPTY_STATE_SCENES[(currentIndex + 1) % EMPTY_STATE_SCENES.length].id
      })
    }, EMPTY_STATE_SCENE_DURATION_MS)

    return () => window.clearInterval(sceneTimer)
  }, [])

  return (
    <div className="hero-visual hero-visual-carousel" aria-label="Inspirational scenes featuring Xtina">
      <div className="hero-carousel-stage" data-scene={activeScene} style={{ '--scene-duration': `${EMPTY_STATE_SCENE_DURATION_MS}ms` }}>
        {EMPTY_STATE_SCENES.map((scene) => (
          <img
            key={scene.id}
            data-scene={scene.id}
            className={`hero-carousel-image${scene.id === activeScene ? ' active' : ''}`}
            src={scene.src}
            alt={scene.alt}
            aria-hidden={scene.id !== activeScene}
          />
        ))}
        <span className="hero-reading-badge v1" aria-hidden="true">5.8 <small>mmol/L</small></span>
        <span className="hero-reading-badge v2" aria-hidden="true">7.1 <small>mmol/L</small></span>
        <span className="hero-reading-badge v3" aria-hidden="true">6.3 <small>mmol/L</small></span>
      </div>
    </div>
  )
}

function EmptyState({ onImport, share, onShareConnect, onViewData }) {
  return (
    <main className="hero-main view-enter" id="top">
      <section className="hero-layout" aria-labelledby="empty-heading">
        <div className="hero-copy">
          <p className="eyebrow">{EMPTY_STATE_COPY.eyebrow}</p>
          <h1 id="empty-heading">{EMPTY_STATE_COPY.heading}</h1>
          <DataImport empty onImport={onImport} share={share} onShareConnect={onShareConnect} />
        </div>
        <EmptyStateVisual />
      </section>

      <section className="hero-steps" aria-label="How connecting works">
        {EMPTY_STATE_COPY.steps.map(([number, title, description]) => (
          <div className="card" key={number}>
            <h2>{number}</h2>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        ))}
      </section>

      <ColorAudit onViewData={onViewData} />
    </main>
  )
}

function AccountMenu({ firstName, source, onClear }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const isLive = isDexcomShareSource(source)

  useEffect(() => {
    if (!isOpen) return undefined

    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false)
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  async function handleClear() {
    await onClear()
    setIsOpen(false)
  }

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className="avatar account-trigger"
        aria-label={firstName ? `Open profile for ${firstName}` : 'Open profile menu'}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        style={firstName ? { backgroundColor: AVATAR_BACKGROUND } : undefined}
      >
        {!firstName ? <UserRound size={17} /> : firstName.charAt(0).toUpperCase()}
      </button>
      {isOpen && (
        <div className="dropdown-menu account-dropdown" role="menu">
          <button type="button" className="dropdown-item" role="menuitem" onClick={handleClear}>
            <X size={16} /> {isLive ? 'Disconnect Dexcom' : 'Remove Imported Data'}
          </button>
        </div>
      )}
    </div>
  )
}

function Metric({ metric }) {
  const Icon = metric.Icon

  return (
    <Card className={`metric-item metric-${metric.tone}`}>
      <div className="metric-heading">
        <span>{metric.label}</span>
        <Icon className="icon-metric" size={24} aria-hidden="true" />
      </div>
      <h3>{metric.value}{metric.unit && <span className="metric-unit">{metric.unit}</span>}</h3>
      <small>{metric.detail}</small>
    </Card>
  )
}

function MetricSummary({ summary }) {
  const readingCount = summary?.readings.length
  const metrics = [
    {
      label: 'Time in Range',
      value: summary ? `${Math.round(summary.inRange * 100)}%` : '86%',
      detail: summary ? `Across ${readingCount} readings today` : 'A mostly steady day',
      Icon: Star,
      tone: 'range',
    },
    {
      label: 'Average',
      value: summary ? summary.average.toFixed(1) : '7.1',
      unit: GLUCOSE_TARGET.unit,
      detail: 'The day in one number',
      Icon: Droplets,
      tone: 'average',
    },
    {
      label: 'Highest',
      value: summary ? summary.highest.value.toFixed(1) : '10.8',
      unit: GLUCOSE_TARGET.unit,
      detail: `At ${summary ? formatTime(summary.highest.timestamp) : '8:42 AM'}`,
      Icon: ArrowUp,
      tone: 'highest',
    },
    {
      label: 'Lowest',
      value: summary ? summary.lowest.value.toFixed(1) : '4.2',
      unit: GLUCOSE_TARGET.unit,
      detail: `At ${summary ? formatTime(summary.lowest.timestamp) : '3:18 AM'}`,
      Icon: ArrowDown,
      tone: 'lowest',
    },
  ]

  return (
    <div className="metrics-side" aria-label="Glucose summary metrics">
      {metrics.map((metric) => <Metric key={metric.label} metric={metric} />)}
    </div>
  )
}

function LoadingDashboard({ greeting, firstName }) {
  return (
    <main className="data-main loading-main view-enter" id="top" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading glucose data</span>
      <section className="data-section primary-data loading-data" aria-label="Loading current glucose and chart">
        <div className="panel-heading">
          <div className="reading-block" aria-hidden="true">
            <p className="dashboard-welcome">{greeting}{firstName ? `, ${firstName}` : ''}.</p>
            <span className="skeleton skeleton-reading" />
            <span className="skeleton skeleton-trend" />
            <span className="skeleton skeleton-updated" />
          </div>
          <span className="skeleton skeleton-ranges" aria-hidden="true" />
        </div>
        <Card className="card-chart">
          <div className="skeleton skeleton-chart" aria-hidden="true">
            <span className="loading-chart-line" />
          </div>
        </Card>
      </section>

      <section className="overview metrics-overview" aria-label="Loading glucose summary">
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
  )
}

function App() {
  const [glucoseReadings, setGlucoseReadings] = useState(null)
  const [source, setSource] = useState('')
  const [viewMode, setViewMode] = useState('empty')
  const [rangeHours, setRangeHours] = useState(6)
  const [firstName, setFirstName] = useState(getUserFirstName)
  const [share, setShare] = useState({ configured: true, connected: false, loading: true, error: '' })

  async function loadDexcomShare({ preserveExisting = false } = {}) {
    setShare((current) => ({ ...current, loading: true, error: '' }))
    try {
      const records = await getDexcomShareReadings(24)
      if (!records.length) throw new Error('Dexcom Share has no glucose readings from the last 24 hours.')
      setGlucoseReadings(records)
      setSource('Dexcom Share - Live')
      setViewMode('filled')
      setShare((current) => ({ ...current, connected: true, loading: false }))
    } catch (error) {
      if (!preserveExisting) {
        setGlucoseReadings(null)
        setSource('')
        setViewMode('empty')
      }
      setShare((current) => ({ ...current, loading: false, error: error.message }))
      throw error
    }
  }

  useEffect(() => {
    getDexcomShareStatus()
      .then((status) => {
        setShare({ ...status, loading: false, error: '' })
        if (status.connected) loadDexcomShare().catch(() => {})
      })
      .catch((error) => setShare({ configured: false, connected: false, loading: false, error: error.message }))
  }, [])

  async function handleShareConnect(name, username, password) {
    setShare((current) => ({ ...current, loading: true, error: '' }))
    try {
      await connectDexcomShare(username, password)
      await loadDexcomShare()
      setFirstName(setUserFirstName(name))
    } catch (error) {
      setShare((current) => ({ ...current, loading: false, error: error.message }))
      throw error
    }
  }

  async function clearData() {
    if (isDexcomShareSource(source)) await disconnectDexcomShare()
    setGlucoseReadings(null)
    setSource('')
    setViewMode('empty')
    setShare((current) => ({ ...current, connected: false, error: '' }))
  }
  const greeting = getGreeting()
  const displayReadings = glucoseReadings ?? sampleReadings
  const summary = useMemo(() => glucoseReadings ? summarizeDay(glucoseReadings) : null, [glucoseReadings])
  const dayParts = useMemo(() => summarizeDayParts(displayReadings), [displayReadings])
  const chartData = useMemo(() => {
    if (summary && glucoseReadings) {
      const cutoff = summary.latest.timestamp.getTime() - rangeHours * 60 * 60 * 1000
      return glucoseReadings.filter((reading) => reading.timestamp.getTime() >= cutoff)
    }
    const samplePoints = rangeHours * 12 + 1
    return sampleReadings.slice(-samplePoints)
  }, [summary, glucoseReadings, rangeHours])
  const currentValue = summary?.latest.value ?? 6.4
  const currentGlucoseState = glucoseStateFor(currentValue)
  
  const glucoseTrend = isDexcomShareSource(source) && summary?.latest.trend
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
  const TrendIcon = glucoseTrend.Icon
  const latestDate = summary?.latest.timestamp
  const readingAgeMinutes = latestDate ? Math.max(0, Math.floor((Date.now() - latestDate.getTime()) / 60_000)) : null
  const readingIsStale = readingAgeMinutes !== null && readingAgeMinutes > GLUCOSE_FRESHNESS.staleAfterMinutes
  const dateLabel = formatLongDate(latestDate ?? sampleReadings.at(-1).timestamp)
  const isLoading = share.loading && !glucoseReadings

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Show Basal Instinct home" onClick={() => setViewMode('empty')}>
          <span className="icon-brand"><Droplets size={19} strokeWidth={2.2} /></span>
          <span className="name-brand">
            <span className="first-brand">basal</span><span className="last-brand">instinct</span>
          </span>
        </a>
        {source && <div className="top-actions">
          <AccountMenu firstName={firstName} source={source} onClear={clearData} />
        </div>}
      </header>

      {isLoading ? (
        <LoadingDashboard greeting={greeting} firstName={firstName} />
      ) : viewMode === 'empty' ? (
        <EmptyState share={share} onShareConnect={handleShareConnect} onViewData={() => setViewMode('filled')} onImport={(data, name) => { setGlucoseReadings(data); setSource(name); setViewMode('filled') }} />
      ) : (
      <main className="data-main view-enter" id="top">
        <section className="data-section primary-data" aria-labelledby="glucose-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">{dateLabel}</p>
              <h2 className="dashboard-welcome">{greeting}{firstName ? `, ${firstName}` : ''}.</h2>
            </div>
          </div>
          <Card className="card-chart">
            <div className="chart-toolbar">
              <div className={`reading-block reading-block-${currentGlucoseState.id}`}>
                <h1 className="reading-value" id="glucose-heading">
                  {currentValue.toFixed(1)}
                  <span className="metric-unit">{GLUCOSE_TARGET.unit}</span>
                  <span className="arrow-trend" title={glucoseTrend.label}><TrendIcon aria-hidden="true" size={24} /></span>
                </h1>
                {currentGlucoseState.label && <p className="reading-status">{currentGlucoseState.label}</p>}
                <p className={`updated${readingIsStale ? ' stale' : ''}`}>{latestDate ? `${readingIsStale ? 'Stale reading since' : 'Updated'} ${formatTime(latestDate)}${readingAgeMinutes !== null ? ` (${readingAgeMinutes} min ago)` : ''}` : 'Updated 2 minutes ago'}</p>
              </div>
              <div className="chart-controls">
                <div className="range-switch" role="group" aria-label="Glucose chart time range">
                  {timeRanges.map((hours) => (
                    <button
                      type="button"
                      key={hours}
                      className={rangeHours === hours ? 'active' : ''}
                      onClick={() => setRangeHours(hours)}
                      aria-pressed={rangeHours === hours}
                    >
                      {hours}h
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <Suspense fallback={<div className="chart-wrap skeleton" aria-busy="true"><span className="visually-hidden">Loading glucose chart…</span></div>}>
              <GlucoseChart data={chartData} rangeHours={rangeHours} />
            </Suspense>
            <div className="glucose-legend" aria-label="Glucose reading colors">
              <span><i className="icon-legend success" /> In range</span>
              <span><i className="icon-legend warning" /> Above {GLUCOSE_TARGET.high.toFixed(1)}</span>
              <span><i className="icon-legend danger" /> Below {GLUCOSE_TARGET.low.toFixed(1)}</span>
            </div>
          </Card>
        </section>

        <section className="day-rhythm" aria-label="Day rhythm">
          {dayParts.map((period) => {
            const Icon = DAY_PART_ICONS[period.id]
            return (
              <div className={period.status === 'upcoming' ? 'upcoming' : undefined} key={period.id}>
                <Icon className="icon-day-rhythm" size={24} />
                <span>{period.label}</span>
                <strong>
                  {period.status === 'upcoming'
                    ? 'n/a'
                    : period.inRange === null
                      ? 'No readings'
                      : `${Math.round(period.inRange * 100)}% in range`}
                </strong>
              </div>
            )
          })}
        </section>

        <section className="overview metrics-overview" aria-label="Glucose summary">
          <MetricSummary summary={summary} />
        </section>
      </main>
      )}

      <footer><span>Built with care, one reading at a time.</span></footer>
    </div>
  )
}

export default App
