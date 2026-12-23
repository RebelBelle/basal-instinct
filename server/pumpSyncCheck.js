import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  CONNECTION_HEALTH,
  NIGHTSCOUT_HISTORY,
} from '../src/config/dataSources.js';
import { INSULIN_BASAL_EVENT_TYPE } from '../src/config/insulin.js';
import { readNightscoutConnection } from './nightscoutConnection.js';

const TIMEOUT_MS = 5_000;
const MINUTE_MS = 60_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

const run = promisify(execFile);

// `docker ps` only asks; it never starts Docker Desktop.
async function dockerState() {
  try {
    const { stdout } = await run(
      'docker',
      [
        'ps',
        '--format',
        '{{.Label "com.docker.compose.service"}}\t{{.Status}}',
      ],
      { timeout: TIMEOUT_MS },
    );
    const services = stdout
      .trim()
      .split('\n')
      .map((line) => line.split('\t'));
    return { running: true, services: Object.fromEntries(services) };
  } catch (error) {
    return error.code === 'ENOENT' ? { missing: true } : { running: false };
  }
}

function formatAge(minutes) {
  if (minutes < 120) return `${Math.round(minutes)} minutes`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} hours` : `${Math.round(hours / 24)} days`;
}

// Docker words an uptime under 90 minutes in seconds, minutes or "About an hour".
const justStarted = (status = '') => /second|minute|an hour/.test(status);

const problem = (message) => ({ state: 'problem', message });
const catchingUp = (message) => ({ state: 'catchingUp', message });

/**
 * Returns `{ state, message }`, or null when no pump is connected. Docker being
 * off is normal: the hourly catch-up fills the gap once it runs again.
 */
export async function checkPumpSync(
  env,
  { now = Date.now(), getDockerState = dockerState } = {},
) {
  let connection;
  try {
    connection = await readNightscoutConnection(env);
  } catch (error) {
    return problem(error.message);
  }
  if (!connection?.siteUrl) return null;

  const isLocal = LOCAL_HOSTS.includes(new URL(connection.siteUrl).hostname);
  const docker = isLocal ? await getDockerState() : { missing: true };
  if (docker.running === false)
    return catchingUp(
      'Docker is off, so pump data is not updating. Missed data fills in within about an hour of opening Docker Desktop.',
    );

  const url = new URL('/api/v1/treatments.json', connection.siteUrl);
  const { connectCheckDays } = NIGHTSCOUT_HISTORY;
  url.searchParams.set('find[eventType]', INSULIN_BASAL_EVENT_TYPE);
  url.searchParams.set(
    'find[created_at][$gte]',
    new Date(now - connectCheckDays * 24 * 60 * MINUTE_MS).toISOString(),
  );
  url.searchParams.set('count', '1');
  if (connection.token) url.searchParams.set('token', connection.token);

  let records;
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403)
      return problem(
        'Nightscout is running but refused the saved access token. Reconnect the pump in the app.',
      );
    if (!response.ok)
      return problem(
        `Nightscout answered with an error (${response.status}). Its database may be stopped.`,
      );
    records = await response.json();
  } catch {
    return problem(
      docker.running
        ? 'Docker is running, but Nightscout is not answering.'
        : `Nightscout is not answering at ${connection.siteUrl}.`,
    );
  }

  if (docker.running && !('tconnectsync' in docker.services))
    return problem(
      'Nightscout is running, but the pump sync (tconnectsync) is stopped.',
    );
  const age = records.length
    ? (now - Date.parse(records[0].created_at)) / MINUTE_MS
    : Infinity;
  if (age <= CONNECTION_HEALTH.pumpStaleAfterMinutes)
    return {
      state: 'ok',
      message: `Newest is ${formatAge(Math.max(age, 0))} old.`,
    };

  const gap = records.length
    ? `The newest pump data is ${formatAge(age)} old.`
    : `Nightscout has no pump data from the last ${connectCheckDays} days.`;
  return justStarted(docker.services?.tconnectsync)
    ? catchingUp(
        `${gap} Docker just started, so missed data is still filling in.`,
      )
    : problem(
        `${gap} If this computer just woke up, give it an hour. Otherwise the pump sync or the phone upload may have stopped.`,
      );
}

export async function reportPumpSync(env, log = console) {
  try {
    const result = await checkPumpSync(env);
    if (!result) return;
    if (result.state === 'problem')
      log.warn(`\nPUMP DATA PROBLEM: ${result.message}\n`);
    else if (result.state === 'catchingUp')
      log.info(`Pump data note: ${result.message}`);
    else log.info(`Pump data OK. ${result.message}`);
  } catch (error) {
    log.warn(`Pump data check failed: ${error.message}`);
  }
}

export default function pumpSyncCheckPlugin(env) {
  let config;
  return {
    name: 'pump-sync-check',
    configResolved(resolved) {
      config = resolved;
    },
    // After the server starts, because Vite clears the terminal on startup
    configureServer(server) {
      server.httpServer?.once('listening', () =>
        reportPumpSync(env, config.logger),
      );
    },
    async closeBundle() {
      if (config.command === 'build') await reportPumpSync(env, config.logger);
    },
  };
}
