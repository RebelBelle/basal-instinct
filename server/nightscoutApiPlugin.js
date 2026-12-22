import crypto from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NIGHTSCOUT_HISTORY } from '../src/config/dataSources.js';
import { INSULIN_BASAL_EVENT_TYPE } from '../src/config/insulin.js';
import { errorBody, publicError } from './apiErrors.js';
import { isCrossSite, isJsonRequest } from './sameOrigin.js';

export default function nightscoutApiPlugin(env) {
  const sessionSecret = env.BASAL_INSTINCT_SESSION_SECRET;
  const sessionFile =
    env.NIGHTSCOUT_SESSION_FILE ||
    path.resolve(process.cwd(), '.nightscout-session.local');
  const sessionCookie = 'basal_instinct_nightscout_session';

  // An error that belongs to one connection field (`siteUrl` or `token`), so
  // the wizard can show it under that field.
  function fieldError(message, field, options) {
    return publicError(message, { field }, options);
  }

  function sendJson(response, status, body) {
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify(body));
  }

  function cookies(request) {
    return Object.fromEntries(
      (request.headers.cookie || '')
        .split(';')
        .filter(Boolean)
        .map((item) => {
          const [key, ...value] = item.trim().split('=');
          return [key, decodeURIComponent(value.join('='))];
        }),
    );
  }

  function storageKey() {
    return crypto
      .createHash('sha256')
      .update(`basal-instinct:nightscout:${sessionSecret}`)
      .digest();
  }

  function signedSessionId(sessionId) {
    const signature = crypto
      .createHmac('sha256', storageKey())
      .update(sessionId)
      .digest('base64url');
    return `${sessionId}.${signature}`;
  }

  function activeSessionId(request) {
    if (!sessionSecret) return '';
    const value = cookies(request)[sessionCookie];
    if (!value) return '';
    const separator = value.lastIndexOf('.');
    if (separator < 1) return '';
    const sessionId = value.slice(0, separator);
    const supplied = Buffer.from(value.slice(separator + 1));
    const expected = Buffer.from(
      signedSessionId(sessionId).slice(separator + 1),
    );
    return supplied.length === expected.length &&
      crypto.timingSafeEqual(supplied, expected)
      ? sessionId
      : '';
  }

  async function readConnection() {
    try {
      const envelope = JSON.parse(await readFile(sessionFile, 'utf8'));
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        storageKey(),
        Buffer.from(envelope.iv, 'base64url'),
      );
      decipher.setAuthTag(Buffer.from(envelope.tag, 'base64url'));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(envelope.data, 'base64url')),
        decipher.final(),
      ]);
      return JSON.parse(plaintext.toString('utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw publicError(
        'The stored Nightscout connection could not be opened. Remove the local session file and reconnect.',
        {},
        { cause: error },
      );
    }
  }

  async function writeConnection(connection) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', storageKey(), iv);
    const data = Buffer.concat([
      cipher.update(JSON.stringify(connection), 'utf8'),
      cipher.final(),
    ]);
    const envelope = JSON.stringify({
      iv: iv.toString('base64url'),
      tag: cipher.getAuthTag().toString('base64url'),
      data: data.toString('base64url'),
    });
    const temporaryFile = path.resolve(
      path.dirname(sessionFile),
      '.nightscout-session.tmp.local',
    );
    await writeFile(temporaryFile, envelope, { mode: 0o600 });
    await rename(temporaryFile, sessionFile);
  }

  async function requestBody(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 16_384) throw publicError('Connection details are too large.');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  }

  function normalizedSiteUrl(value) {
    const url = new URL(value);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
      throw fieldError('Nightscout must use HTTPS.', 'siteUrl');
    }
    if (url.username || url.password)
      throw fieldError(
        'Enter the access token separately from the site URL.',
        'siteUrl',
      );
    url.pathname = url.pathname.replace(/\/$/, '');
    url.search = '';
    url.hash = '';
    return url.toString().replace(/\/$/, '');
  }

  // Most endpoints return a list of records; status.json returns one object.
  async function nightscoutGet(
    connection,
    pathname,
    params,
    { list = true } = {},
  ) {
    const url = new URL(pathname, `${connection.siteUrl}/`);
    for (const [key, value] of Object.entries(params))
      url.searchParams.set(key, String(value));
    if (connection.token) url.searchParams.set('token', connection.token);
    const nightscoutResponse = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    const body = await nightscoutResponse.json().catch(() => null);
    const expectedShape = list
      ? Array.isArray(body)
      : Boolean(body) && typeof body === 'object';
    if (!nightscoutResponse.ok || !expectedShape) {
      throw nightscoutResponse.status === 401 ||
        nightscoutResponse.status === 403
        ? fieldError('Nightscout did not accept this read token.', 'token')
        : fieldError(
            `Nightscout could not be reached (${nightscoutResponse.status}).`,
            'siteUrl',
          );
    }
    return body;
  }

  // Nightscout returns records newest first and caps each response at
  // `count`, so page backwards until a short page. Each page repeats the
  // boundary timestamp ($lte) so records sharing it are never skipped;
  // duplicates are dropped by id.
  async function fetchSince(connection, pathname, field, from, filters = {}) {
    const { pageSize, maxPages } = NIGHTSCOUT_HISTORY;
    const records = new Map();
    let until;
    for (let page = 0; page < maxPages; page += 1) {
      const body = await nightscoutGet(connection, pathname, {
        ...filters,
        [`find[${field}][$gte]`]: from,
        ...(until === undefined ? {} : { [`find[${field}][$lte]`]: until }),
        count: pageSize,
      });
      const before = records.size;
      for (const record of body) records.set(record._id, record);
      if (body.length < pageSize) return [...records.values()];
      if (records.size === before) break;
      until = body.at(-1)[field];
    }
    throw publicError(
      'Nightscout returned more records than Basal Instinct can load for this range.',
    );
  }

  const hoursAgo = (hours) => Date.now() - hours * 60 * 60 * 1000;

  const requestedHours = (url) =>
    Math.min(
      Math.max(Number(url.searchParams.get('hours')) || 24, 1),
      NIGHTSCOUT_HISTORY.maxDays * 24,
    );

  async function fetchEntries(connection, from) {
    const entries = await fetchSince(
      connection,
      '/api/v1/entries/sgv.json',
      'date',
      from,
    );
    // Only the fields the app reads, to keep long ranges small.
    return entries.map(({ date, sgv, direction, noise }) => ({
      date,
      sgv,
      direction,
      noise,
    }));
  }

  async function fetchTreatments(connection, hours = 24, eventType = '') {
    const treatments = await fetchSince(
      connection,
      '/api/v1/treatments.json',
      'created_at',
      new Date(hoursAgo(hours)).toISOString(),
      eventType ? { 'find[eventType]': eventType } : {},
    );
    // Basal entries are numerous: keep only the fields the summary reads.
    return eventType === INSULIN_BASAL_EVENT_TYPE
      ? treatments.map(({ created_at: createdAt, duration, rate }) => ({
          created_at: createdAt,
          duration,
          rate,
        }))
      : treatments;
  }

  // The pump's insulin on board, which Nightscout keeps with device statuses
  async function fetchInsulinOnBoard(connection, hours) {
    const statuses = await fetchSince(
      connection,
      '/api/v1/devicestatus.json',
      'created_at',
      new Date(hoursAgo(hours)).toISOString(),
    );
    return statuses
      .filter((status) => Number.isFinite(status.pump?.iob?.iob))
      .map((status) => ({
        created_at: status.created_at,
        units: status.pump.iob.iob,
      }));
  }

  function fetchProfile(connection) {
    // Profile history lets past treatments use the profile active at the time.
    return nightscoutGet(connection, '/api/v1/profile.json', { count: 100 });
  }

  async function middleware(request, response, next) {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/nightscout/')) return next();

    try {
      if (url.pathname === '/api/nightscout/status') {
        const sessionId = activeSessionId(request);
        const connection = sessionId ? await readConnection() : null;
        const connected = Boolean(
          connection && connection.sessionId === sessionId,
        );
        return sendJson(response, 200, {
          configured: Boolean(sessionSecret),
          connected,
        });
      }

      if (request.method === 'POST' && isCrossSite(request)) {
        return sendJson(response, 403, { error: 'Request not allowed' });
      }

      if (!sessionSecret) {
        return sendJson(response, 503, {
          error: 'Add BASAL_INSTINCT_SESSION_SECRET to the server environment.',
        });
      }

      if (
        url.pathname === '/api/nightscout/connect' &&
        request.method === 'POST'
      ) {
        if (!isJsonRequest(request))
          return sendJson(response, 415, { error: 'Send JSON' });
        const body = await requestBody(request);
        let siteUrl;
        try {
          siteUrl = normalizedSiteUrl(String(body.siteUrl || '').trim());
        } catch (error) {
          throw fieldError(
            error.code === 'ERR_INVALID_URL'
              ? 'Enter the full site URL, starting with https://'
              : error.message,
            'siteUrl',
            { cause: error },
          );
        }
        const connection = {
          siteUrl,
          token: String(body.token || '').trim(),
          connectedAt: new Date().toISOString(),
        };
        // Nightscout supplies pump data here, so check for treatments rather
        // than glucose entries.
        const { connectCheckDays } = NIGHTSCOUT_HISTORY;
        const treatments = await nightscoutGet(
          connection,
          '/api/v1/treatments.json',
          {
            'find[created_at][$gte]': new Date(
              hoursAgo(connectCheckDays * 24),
            ).toISOString(),
            count: 1,
          },
        ).catch((error) => {
          throw error instanceof TypeError
            ? fieldError(
                'Could not reach that Nightscout site. Check the URL and that the site is online.',
                'siteUrl',
                { cause: error },
              )
            : error;
        });
        if (!treatments.length)
          throw fieldError(
            `Nightscout connected, but it has no pump data from the last ${connectCheckDays} days. Check that your pump uploader (such as tconnectsync) is running.`,
            'siteUrl',
          );
        const sessionId = crypto.randomBytes(24).toString('base64url');
        await writeConnection({ ...connection, sessionId });
        const secureCookie =
          request.socket.encrypted ||
          request.headers['x-forwarded-proto'] === 'https'
            ? '; Secure'
            : '';
        response.setHeader(
          'Set-Cookie',
          `${sessionCookie}=${signedSessionId(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${secureCookie}`,
        );
        return sendJson(response, 200, {
          connected: true,
          siteUrl: connection.siteUrl,
        });
      }

      const connection = await readConnection();
      if (!connection || connection.sessionId !== activeSessionId(request)) {
        return sendJson(response, 401, {
          error: 'Nightscout is not connected.',
        });
      }

      if (url.pathname === '/api/nightscout/readings') {
        const from = hoursAgo(requestedHours(url));
        // One reading from before the window tells the app whether history
        // goes back further, so a sensor gap at the start of the window is
        // not mistaken for history that only just began.
        const [records, earlier] = await Promise.all([
          fetchEntries(connection, from),
          nightscoutGet(connection, '/api/v1/entries/sgv.json', {
            'find[date][$lt]': from,
            count: 1,
          }),
        ]);
        return sendJson(response, 200, {
          siteUrl: connection.siteUrl,
          records,
          hasEarlierReadings: earlier.length > 0,
        });
      }

      if (url.pathname === '/api/nightscout/treatments') {
        const hours = requestedHours(url);
        const records = await fetchTreatments(
          connection,
          hours,
          url.searchParams.get('eventType') || '',
        );
        return sendJson(response, 200, {
          siteUrl: connection.siteUrl,
          records,
        });
      }

      if (url.pathname === '/api/nightscout/insulin-on-board') {
        return sendJson(response, 200, {
          records: await fetchInsulinOnBoard(connection, requestedHours(url)),
        });
      }

      // The user's own alarm thresholds (mg/dL) from their Nightscout
      // settings, such as BG_LOW for urgent low.
      if (url.pathname === '/api/nightscout/thresholds') {
        const status = await nightscoutGet(
          connection,
          '/api/v1/status.json',
          {},
          { list: false },
        );
        return sendJson(response, 200, {
          thresholds: status?.settings?.thresholds ?? {},
        });
      }

      if (url.pathname === '/api/nightscout/profile') {
        const records = await fetchProfile(connection);
        return sendJson(response, 200, {
          siteUrl: connection.siteUrl,
          records,
        });
      }

      if (
        url.pathname === '/api/nightscout/disconnect' &&
        request.method === 'POST'
      ) {
        await writeConnection({ disconnectedAt: new Date().toISOString() });
        response.setHeader(
          'Set-Cookie',
          `${sessionCookie}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
        );
        return sendJson(response, 200, { connected: false });
      }

      return sendJson(response, 404, { error: 'Not found' });
    } catch (error) {
      return sendJson(response, 500, errorBody(error));
    }
  }

  return {
    name: 'nightscout-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
