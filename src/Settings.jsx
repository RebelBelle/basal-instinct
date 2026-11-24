import { useEffect, useState } from 'react';
import Card, { CardHeader } from './components/Card.jsx';
import Footer from './components/Footer.jsx';
import PageAccountMenu from './components/PageAccountMenu.jsx';
import Topbar from './components/Topbar.jsx';
import {
  PUMP_SETTINGS_DIA,
  PUMP_SETTINGS_SCHEDULES,
} from './config/pumpSettings.js';
import { formatCalendarDate, formatClockTime } from './lib/dateFormatters.js';
import { getProfileHistory } from './lib/nightscoutProfile.js';
import { settingsHistory } from './lib/pumpSettings.js';
import { ROUTES } from './lib/routes.js';

// Settings shown as columns, in order. Targets are left out until it's
// known what tconnectsync uploads for them.
const COLUMNS = Object.freeze(
  ['basal', 'carbRatio', 'correctionFactor'].map((name) => ({
    name,
    label: PUMP_SETTINGS_SCHEDULES[name].label,
  })),
);

const COPY = Object.freeze({
  title: 'Settings',
  pageTitle: 'Settings · Basal Instinct',
  pump: 'Pump',
  loading: 'Loading pump settings',
  empty: 'Add your pump to see its settings here',
  lastChangedLabel: 'Last Changed',
  changedNote: 'Highlighted values changed that day',
  changed: '(changed)',
  profile: 'Active Profile',
  dia: PUMP_SETTINGS_DIA.label,
  diaValue: (hours) => `${NUMBER.format(hours)} ${PUMP_SETTINGS_DIA.unit}`,
  time: 'Starts At',
  caption: 'Pump schedule by time of day',
});

const NUMBER = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

const valueAt = (schedule, seconds) =>
  schedule.findLast((entry) => entry.seconds <= seconds)?.value ?? null;

// One row per time of day where any shown setting starts a new segment.
function scheduleRows(schedules, previousSchedules = null) {
  const times = [
    ...new Set(
      COLUMNS.flatMap(({ name }) =>
        [...schedules[name], ...(previousSchedules?.[name] ?? [])].map(
          (entry) => entry.seconds,
        ),
      ),
    ),
  ].sort((a, b) => a - b);
  return times.map((seconds) => ({
    seconds,
    values: Object.fromEntries(
      COLUMNS.map(({ name }) => [name, valueAt(schedules[name], seconds)]),
    ),
  }));
}

function timeOfDay(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return formatClockTime(new Date(2000, 0, 1, hours, minutes), {
    showMinutes: minutes !== 0,
  });
}

function PumpSchedule({ current, previous, lastChange }) {
  const rows = scheduleRows(current.schedules, previous?.schedules);
  const changes = lastChange?.changes;

  return (
    <div className="settings-pump">
      <div className="settings-summary">
        <dl className="settings-facts">
          {lastChange && (
            <div>
              <dt>{COPY.lastChangedLabel}</dt>
              <dd>{formatCalendarDate(lastChange.time)}</dd>
            </div>
          )}
          <div>
            <dt>{COPY.profile}</dt>
            <dd>{current.profileName}</dd>
          </div>
          {current.dia !== null && (
            <div>
              <dt>{COPY.dia}</dt>
              <dd>
                <span className={changes?.dia ? 'settings-changed' : undefined}>
                  {COPY.diaValue(current.dia)}
                </span>
                {changes?.dia && (
                  <span className="visually-hidden"> {COPY.changed}</span>
                )}
              </dd>
            </div>
          )}
        </dl>
        {lastChange && (
          <p className="settings-note">
            <span className="settings-changed-swatch" aria-hidden="true" />
            {COPY.changedNote}
          </p>
        )}
      </div>
      {/* Scrolls sideways on narrow screens, so it takes keyboard focus */}
      <div
        className="settings-table-scroll"
        tabIndex={0}
        role="region"
        aria-label={COPY.caption}>
        <table className="settings-table">
          <caption className="visually-hidden">{COPY.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{COPY.time}</th>
              {COLUMNS.map(({ name, label }) => (
                <th scope="col" key={name}>
                  {label}
                  <span className="settings-unit">
                    {PUMP_SETTINGS_SCHEDULES[name].unit}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              return (
                <tr key={row.seconds}>
                  <th scope="row">{timeOfDay(row.seconds)}</th>
                  {COLUMNS.map(({ name }) => {
                    const value = row.values[name];
                    const changed =
                      previous !== null &&
                      valueAt(previous.schedules[name], row.seconds) !== value;

                    return (
                      <td
                        key={name}
                        className={changed ? 'settings-changed' : undefined}>
                        {value === null ? '' : NUMBER.format(value)}
                        {changed && (
                          <span className="visually-hidden">
                            {' '}
                            {COPY.changed}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Settings() {
  const [history, setHistory] = useState(null);

  useEffect(() => {
    document.title = COPY.pageTitle;
    let active = true;
    getProfileHistory().then((profiles) => {
      if (active) setHistory(settingsHistory(profiles));
    });
    return () => {
      active = false;
    };
  }, []);

  const loading = history === null;
  const current = history?.current;
  const lastChange = history?.changes.at(-1);
  const previous = history?.previous ?? null;

  return (
    <div className="app-shell">
      <Topbar homeHref={ROUTES.dashboard}>
        <PageAccountMenu />
      </Topbar>

      <main className="main settings-page">
        <h1>{COPY.title}</h1>
        <Card
          as="section"
          className="card-settings"
          aria-labelledby="settings-pump"
          aria-busy={loading || undefined}>
          <CardHeader id="settings-pump" icon="Droplet" title={COPY.pump} />
          {loading ? (
            <div className="settings-skeleton">
              <span className="visually-hidden" role="status">
                {COPY.loading}
              </span>
              {[0, 1, 2, 3].map((row) => (
                <span
                  className="skeleton skeleton-row"
                  aria-hidden="true"
                  key={row}
                />
              ))}
            </div>
          ) : current ? (
            <PumpSchedule
              current={current}
              previous={previous}
              lastChange={lastChange}
            />
          ) : (
            <p className="settings-meta">{COPY.empty}</p>
          )}
        </Card>
      </main>

      <Footer />
    </div>
  );
}
