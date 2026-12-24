import crypto from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import DexcomShare, { AccountError, Region } from 'dexcom-share-client';
import { dexcomShareTimestamp } from './server/dexcomShareTimestamp.js';
import { errorBody, publicError } from './server/apiErrors.js';
import { isCrossSite, isJsonRequest } from './server/sameOrigin.js';
import { mgDlToMmolL } from './src/config/glucose.js';

class CompatibleDexcomShare extends DexcomShare {
  async _getAccountId() {
    const response = await super._getAccountId();
    return typeof response === 'object' && response
      ? response.accountId
      : response;
  }
}

function dexcomShareApiPlugin(env) {
  const sessionSecret = env.BASAL_INSTINCT_SESSION_SECRET;
  const sessionFile =
    env.DEXCOM_SHARE_SESSION_FILE ||
    path.resolve(process.cwd(), '.dexcom-share-session.local');
  const sessionCookie = 'basal_instinct_dexcom_share_session';
  const clients = new Map();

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
      .update(`basal-instinct:dexcom-share:${sessionSecret}`)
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
        'The stored Dexcom Share connection could not be opened. Remove the local session file and reconnect.',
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
      '.dexcom-share-session.tmp.local',
    );
    await writeFile(temporaryFile, envelope, { mode: 0o600 });
    await rename(temporaryFile, sessionFile);
  }

  async function requestBody(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 8_192) throw publicError('Connection details are too large.');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  }

  function clientFor(connection) {
    if (!clients.has(connection.sessionId)) {
      clients.set(
        connection.sessionId,
        new CompatibleDexcomShare({
          username: connection.username,
          password: connection.password,
          region: Region.OUS,
        }),
      );
    }
    return clients.get(connection.sessionId);
  }

  async function readingsFor(connection, hours) {
    const minutes = Math.min(Math.max(Math.ceil(hours * 60), 1), 1440);
    const count = Math.min(Math.ceil(minutes / 5) + 2, 288);
    return clientFor(connection).getGlucoseReadings(minutes, count);
  }

  function publicReadings(readings) {
    return readings.map((reading) => ({
      timestamp: dexcomShareTimestamp(reading).toISOString(),
      value: mgDlToMmolL(reading.mgDl),
      trend: reading.trendDirection,
      status:
        reading.trendDirection === 'NotComputable' ||
        reading.trendDirection === 'RateOutOfRange'
          ? 'trend-unavailable'
          : 'ok',
    }));
  }

  function safeError(error) {
    if (error instanceof AccountError) {
      return 'Username or password is incorrect. Please try again.';
    }
    return 'Dexcom Share is temporarily unavailable. Try again later.';
  }

  async function middleware(request, response, next) {
    // Matched before parsing: URL throws on paths such as //[ and stops the server.
    if (!request.url.startsWith('/api/dexcom-share/')) return next();
    const url = new URL(request.url, 'http://localhost');

    try {
      if (url.pathname === '/api/dexcom-share/status') {
        const sessionId = activeSessionId(request);
        const connection = sessionId ? await readConnection() : null;
        return sendJson(response, 200, {
          configured: Boolean(sessionSecret),
          connected: Boolean(connection && connection.sessionId === sessionId),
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
        url.pathname === '/api/dexcom-share/connect' &&
        request.method === 'POST'
      ) {
        if (!isJsonRequest(request))
          return sendJson(response, 415, { error: 'Send JSON' });
        const body = await requestBody(request);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        if (!username || !password)
          return sendJson(response, 400, {
            error: 'Enter your Dexcom username and password.',
          });

        const sessionId = crypto.randomBytes(24).toString('base64url');
        const connection = {
          username,
          password,
          sessionId,
          region: 'ous',
          connectedAt: new Date().toISOString(),
        };
        try {
          const readings = await readingsFor(connection, 1);
          if (!readings.length) throw new Error('No readings');
        } catch (error) {
          clients.delete(sessionId);
          return sendJson(response, error instanceof AccountError ? 401 : 502, {
            error: safeError(error),
            // Wrong sign-in shows under the password field.
            field: error instanceof AccountError ? 'password' : undefined,
          });
        }

        await writeConnection(connection);
        const secureCookie =
          request.socket.encrypted ||
          request.headers['x-forwarded-proto'] === 'https'
            ? '; Secure'
            : '';
        response.setHeader(
          'Set-Cookie',
          `${sessionCookie}=${signedSessionId(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${secureCookie}`,
        );
        return sendJson(response, 200, { connected: true });
      }

      const connection = await readConnection();
      if (!connection || connection.sessionId !== activeSessionId(request)) {
        return sendJson(response, 401, {
          error: 'Dexcom Share is not connected.',
        });
      }

      if (url.pathname === '/api/dexcom-share/readings') {
        const hours = Math.min(
          Math.max(Number(url.searchParams.get('hours')) || 24, 1),
          24,
        );
        try {
          return sendJson(response, 200, {
            records: publicReadings(await readingsFor(connection, hours)),
          });
        } catch (error) {
          if (error instanceof AccountError)
            clients.delete(connection.sessionId);
          return sendJson(response, error instanceof AccountError ? 401 : 502, {
            error: safeError(error),
          });
        }
      }

      if (
        url.pathname === '/api/dexcom-share/disconnect' &&
        request.method === 'POST'
      ) {
        clients.delete(connection.sessionId);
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
    name: 'dexcom-share-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

const DEFAULT_DEV_PORT = 5180;

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const plugins = [react(), dexcomShareApiPlugin(env)];
  if (env.ENABLE_NIGHTSCOUT === 'true') {
    const { default: nightscoutApiPlugin } =
      await import('./server/nightscoutApiPlugin.js');
    const { default: pumpSyncCheckPlugin } =
      await import('./server/pumpSyncCheck.js');
    plugins.push(nightscoutApiPlugin(env), pumpSyncCheckPlugin(env));
  }
  return {
    plugins,
    build: {
      cssMinify: true,
      sourcemap: false,
    },
    // A dedicated port keeps this app from sharing 5173 with other local
    // Vite projects; strictPort fails loudly instead of silently moving.
    // Local only by default: the API holds health-data credentials. The
    // preview server inherits this host.
    server: {
      fs: {
        // Vite's defaults plus the encrypted session files.
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.local'],
      },
      host: env.BASAL_INSTINCT_HOST || 'localhost',
      port: Number(env.BASAL_INSTINCT_PORT) || DEFAULT_DEV_PORT,
      strictPort: true,
    },
  };
});
