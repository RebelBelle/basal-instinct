import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { DATA_SOURCE_FEATURES } from './config/dataSources.js'
import { glucoseStateFor, GLUCOSE_FRESHNESS, GLUCOSE_TARGET, GLUCOSE_NULL_PLACEHOLDER } from './config/glucose.js'
import { PATTERN_RANGE_OPTIONS } from './config/patterns.js'
import { AVATAR_BACKGROUND } from './config/avatar.js'
import {
  connectDexcomShare,
  disconnectDexcomShare,
  getDexcomShareReadings,
  getDexcomShareStatus,
} from './lib/dexcomShareApi.js'
import { getNightscoutTreatments } from './lib/nightscoutApi.js'
import { formatLongDate, formatTime } from './lib/dateFormatters.js'
import { parseDexcomClarity } from './lib/dexcomClarity.js'
import { summarizeDay, summarizeDayParts } from './lib/glucoseAnalytics.js'
import { getGreeting, getUserFirstName, setUserFirstName } from './lib/userContext.js'
import Button from './components/Button.jsx'
import Card from './components/Card.jsx'
import Dropdown from './components/Dropdown.jsx'
import Icon from './components/Icon.jsx'
import Input from './components/Input.jsx'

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

function DataImport({ onImport, share, onShareConnect, empty = false }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')
  const [showLoginForm, setShowLoginForm] = useState(false)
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
      setShowLoginForm(false)
    } catch (connectError) {
      setError(connectError.message)
    }
  }

  return (
    <div className={`import-area${empty ? ' hero-import' : ''}`}>
      <input ref={inputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={handleFile} />
      <>
        {(!showLoginForm || DATA_SOURCE_FEATURES.clarityCsvImport) && <div className="data-actions">
          {!showLoginForm && <Button variant="primary" onClick={() => setShowLoginForm(true)} disabled={share.loading || !share.configured} aria-expanded={showLoginForm}>
            <Icon name="Droplets" size={17} /> Connect Dexcom <Icon name="ArrowRight" />
          </Button>}
          {DATA_SOURCE_FEATURES.clarityCsvImport && (
            <Button variant="secondary" onClick={() => inputRef.current?.click()}>
              Import CSV
            </Button>
          )}
        </div>}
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
            <div className="form-error" role="alert">
                {share.error && <p>{share.error}</p>}
                {!share.configured && <p>Add <code>BASAL_INSTINCT_SESSION_SECRET</code> to enable secure live connections.</p>}
            </div>
            <Button type="submit" variant="primary" disabled={share.loading}>
              <Icon name="Droplets" size={17} /> Connect Dexcom <Icon name="ArrowRight" />
            </Button>
          </form>
        )}
      </>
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

const HERO_SCENES = Object.freeze([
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
  {
    id: 'bandana-ready',
    src: '/assets/xtina-bandana-ready.png',
    alt: 'Xtina tying a blue bandana around her dog’s neck while wearing a continuous glucose monitor and insulin pump',
  },
  {
    id: 'stretch-buddy',
    src: '/assets/xtina-stretch-buddy.png',
    alt: 'Xtina doing a seated side stretch beside her stretching dog, wearing a continuous glucose monitor and insulin pump',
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

// New scenes automatically reuse the alternating motion variants.
function getHeroMotion(index) {
  return index % 2 === 0 ? 'left' : 'right'
}

function EmptyStateVisual() {
  const [activeSceneIndex, setActiveSceneIndex] = useState(0)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) return undefined

    const sceneTimer = window.setInterval(() => {
      setActiveSceneIndex((currentIndex) => (currentIndex + 1) % HERO_SCENES.length)
    }, EMPTY_STATE_SCENE_DURATION_MS)

    return () => window.clearInterval(sceneTimer)
  }, [])

  return (
    <div className="hero-visual hero-visual-carousel" aria-label="Inspirational scenes featuring Xtina">
      <div className="hero-carousel-stage" data-motion={getHeroMotion(activeSceneIndex)}>
        {HERO_SCENES.map((scene, index) => (
          <img
            key={scene.id}
            data-motion={getHeroMotion(index)}
            className={`hero-carousel-image${index === activeSceneIndex ? ' active' : ''}`}
            src={scene.src}
            alt={scene.alt}
            aria-hidden={index !== activeSceneIndex}
          />
        ))}
        <span className="hero-reading-badge v1" aria-hidden="true">5.8 <small className="metric-unit">mmol/L</small></span>
        <span className="hero-reading-badge v2" aria-hidden="true">7.1 <small className="metric-unit">mmol/L</small></span>
        <span className="hero-reading-badge v3" aria-hidden="true">6.3 <small className="metric-unit">mmol/L</small></span>
      </div>
    </div>
  )
}

function EmptyState({ onImport, share, onShareConnect, onViewData }) {
  return (
    <main className="main hero-main view-enter" id="top">
      <section className="hero-layout" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow">{EMPTY_STATE_COPY.eyebrow}</p>
          <h1 id="hero-heading">{EMPTY_STATE_COPY.heading}</h1>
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

      {/* <ColorAudit onViewData={onViewData} /> */}
    </main>
  )
}

function AccountMenu({ firstName, source, onClear }) {
  const isLive = isDexcomShareSource(source)

  return (
    <Dropdown
      trigger={!firstName ? <Icon name="UserRound" size={17} /> : firstName.charAt(0).toUpperCase()}
      triggerLabel={firstName ? `Open profile menu for ${firstName}` : 'Open profile menu'}
      triggerClassName="avatar"
      className="account-dropdown"
      options={[{ id: 'clear-data', icon: 'LogOut', label: isLive ? 'Disconnect Dexcom' : 'Remove CSV Data', onClick: onClear }]}
    />
  )
}

function Metric({ metric }) {
  return (
    <Card className={`metric-item metric-${metric.tone}`}>
      <div className="metric-heading">
        <span>{metric.label}</span>
        <Icon aria-hidden="true" className="icon-metric" name={metric.icon} size={24} />
      </div>
      <h3>{metric.value}{metric.unit && <small className="metric-unit">{metric.unit}</small>}</h3>
      <small>{metric.detail}</small>
    </Card>
  )
}

function MetricSummary({ summary }) {
  const readingCount = summary?.readings.length
  const metrics = [
    {
      label: 'Time in Range',
      value: summary ? `${Math.round(summary.inRange * 100)}%` : GLUCOSE_NULL_PLACEHOLDER,
      detail: summary ? `Across ${readingCount} readings today` : 'No readings today',
      icon: 'Star',
      tone: 'range',
    },
    {
      label: 'Average',
      value: summary ? summary.average.toFixed(1) : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: 'The day in one number',
      icon: 'Droplets',
      tone: 'average',
    },
    {
      label: 'Highest',
      value: summary ? summary.highest.value.toFixed(1) : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: summary ? `At ${formatTime(summary.highest.timestamp)}` : 'No readings today',
      icon: 'ArrowUp',
      tone: 'highest',
    },
    {
      label: 'Lowest',
      value: summary ? summary.lowest.value.toFixed(1) : GLUCOSE_NULL_PLACEHOLDER,
      unit: GLUCOSE_TARGET.unit,
      detail: summary ? `At ${formatTime(summary.lowest.timestamp)}` : 'No readings today',
      icon: 'ArrowDown',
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
    <main className="main data-main loading-main view-enter" id="top" aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading glucose data</span>
      <section className="data-section primary-data loading-data" aria-label="Loading current glucose and chart">
        <div className="panel-heading">
          <div className="skeleton skeleton-eyebrow" aria-hidden="true"></div>
          <div className="skeleton skeleton-welcome" aria-hidden="true"></div>
        </div>
        <Card className="card-chart">
          <div className="skeleton skeleton-chart" aria-hidden="true"></div>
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
  const [viewMode, setViewMode] = useState('home')
  const [rangeHours, setRangeHours] = useState(6)
  const [now, setNow] = useState(() => new Date())

  const [firstName, setFirstName] = useState(getUserFirstName)
  const [share, setShare] = useState({ configured: true, connected: false, loading: true, error: '' })
  const [treatments, setTreatments] = useState([])
  const [dayRhythmRangeId, setDayRhythmRangeId] = useState('today')

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), GLUCOSE_FRESHNESS.refreshIntervalMs)
    return () => clearInterval(timer)
  }, [])

  async function loadDexcomShare({ preserveExisting = false } = {}) {
    setShare((current) => ({ ...current, loading: true, error: '' }))
    try {
      const records = await getDexcomShareReadings(24)
      setGlucoseReadings(records)
      setSource('Dexcom Share')
      setViewMode('dashboard')
      setShare((current) => ({ ...current, connected: true, loading: false }))
    } catch (error) {
      if (!preserveExisting) {
        setGlucoseReadings(null)
        setSource('')
        setViewMode('home')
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

  useEffect(() => {
    let cancelled = false
    let timer
    async function refreshTreatments() {
      try {
        const records = await getNightscoutTreatments(rangeHours)
        if (!cancelled) setTreatments(records)
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load Nightscout treatments:', error)
          setTreatments([])
        }
      } finally {
        if (!cancelled) timer = setTimeout(refreshTreatments, GLUCOSE_FRESHNESS.refreshIntervalMs)
      }
    }
    refreshTreatments()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [rangeHours])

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
    setViewMode('home')
    setShare((current) => ({ ...current, connected: false, error: '' }))
  }
  const greeting = getGreeting()
  const isLive = isDexcomShareSource(source)
  const displayReadings = useMemo(() => {
    const readings = glucoseReadings ?? sampleReadings
    return isLive
      ? readings.filter((reading) => reading.timestamp.toDateString() === now.toDateString() && reading.timestamp <= now)
      : readings
  }, [glucoseReadings, isLive, now])
  const summary = useMemo(() => summarizeDay(displayReadings), [displayReadings])
  const dayParts = useMemo(() => summarizeDayParts(displayReadings, now), [displayReadings, now])
  const chartEnd = isLive ? now : displayReadings.at(-1)?.timestamp ?? now
  const chartData = useMemo(() => {
    const cutoff = chartEnd.getTime() - rangeHours * 60 * 60 * 1000
    return displayReadings.filter((reading) => reading.timestamp.getTime() >= cutoff)
  }, [displayReadings, chartEnd, rangeHours])
  const currentValue = summary?.latest.value ?? null
  const currentGlucoseState = currentValue === null ? null : glucoseStateFor(currentValue)
  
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
  const latestDate = summary?.latest.timestamp
  const readingAgeMinutes = latestDate ? Math.max(0, Math.floor((now.getTime() - latestDate.getTime()) / 60_000)) : null
  const readingIsStale = readingAgeMinutes !== null && readingAgeMinutes > GLUCOSE_FRESHNESS.staleAfterMinutes
  const dateLabel = formatLongDate(chartEnd)
  const isLoading = share.loading && !glucoseReadings

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Go Home" onClick={() => setViewMode('home')}>
          <span className="icon-brand"><Icon name="Droplets" size={19} strokeWidth={2.2} /></span>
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
      ) : viewMode === 'home' ? (
        <EmptyState share={share} onShareConnect={handleShareConnect} onViewData={() => setViewMode('dashboard')} onImport={(data, name) => { setGlucoseReadings(data); setSource(name); setViewMode('dashboard') }} />
      ) : (
      <main className="main data-main view-enter" id="top">
        <section className="data-section primary-data" aria-labelledby="glucose-heading">
          <div className="panel-heading">
            <p className="eyebrow">{dateLabel}</p>
            <h2 className="dashboard-welcome">{greeting}{firstName ? `, ${firstName}` : ''}.</h2>
          </div>
          <Card className="card-chart">
            <div className="chart-toolbar">
              <div className={`reading-block${currentGlucoseState ? ` reading-block-${currentGlucoseState.id}` : ''}`}>
                <h1 className="reading-value" id="glucose-heading">
                  {currentValue?.toFixed(1) ?? GLUCOSE_NULL_PLACEHOLDER}
                  {currentValue !== null && <span className="arrow-trend" title={glucoseTrend.label}><Icon aria-hidden="true" name={glucoseTrend.icon} size={32} strokeWidth={3} /></span>}
                  <small className="metric-unit">{GLUCOSE_TARGET.unit}</small>
                </h1>
                <p className={`updated${readingIsStale ? ' stale' : ''}`}>{latestDate ? `${readingIsStale ? 'Stale reading since' : 'Updated'} ${formatTime(latestDate)}${readingAgeMinutes !== null ? ` (${readingAgeMinutes} min ago)` : ''}` : 'No glucose readings today'}</p>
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
              <GlucoseChart data={chartData} treatmentData={treatments} rangeHours={rangeHours} endTime={chartEnd} />
            </Suspense>
            <div className="glucose-legend" aria-label="Glucose reading colors">
              <span><i className="icon-legend success" /> In range</span>
              <span><i className="icon-legend warning" /> Above {GLUCOSE_TARGET.high.toFixed(1)}</span>
              <span><i className="icon-legend danger" /> Below {GLUCOSE_TARGET.low.toFixed(1)}</span>
            </div>
          </Card>
        </section>

        <section className="card day-rhythm" aria-label="Day Rhythm">
          <div className="card-heading day-rhythm-heading">
            <Dropdown
              trigger={PATTERN_RANGE_OPTIONS.find(o => o.id === dayRhythmRangeId)?.label}
              triggerLabel="Day rhythm time range"
              triggerClassName="range-switch"
              className="range-dropdown-menu"
              options={PATTERN_RANGE_OPTIONS.map((option) => ({
                id: option.id,
                label: option.label,
                active: option.id === dayRhythmRangeId,
                onClick: () => setDayRhythmRangeId(option.id),
              }))}
            />
          </div>
          {dayParts.map((period) => (
              <div
                className={[
                  'day-part',
                  period.label.toLowerCase(),
                  period.status === 'upcoming' && 'upcoming',
                ]
                  .filter(Boolean)
                  .join(' ')}
                key={period.id}
              >
                <span>{period.label}</span>
                <strong>
                  {period.status === 'upcoming'
                    ? 'n/a'
                    : period.inRange === null
                      ? 'No readings'
                      : `${Math.round(period.inRange * 100)}% in range`}
                </strong>
              </div>
          ))}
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
