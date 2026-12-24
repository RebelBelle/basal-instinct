// Runs the pump data check against a stand-in Nightscout on localhost.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { nightscoutStorageKey } from '../../server/nightscoutConnection.js';
import { checkPumpSync } from '../../server/pumpSyncCheck.js';

const NOW = Date.UTC(2026, 11, 1, 12);
const minutesAgo = (minutes) => [
  { created_at: new Date(NOW - minutes * 60_000).toISOString() },
];

let folder;
let env;
let server;
let siteUrl;
let reply;

async function saveConnection(connection) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    'aes-256-gcm',
    nightscoutStorageKey(env),
    iv,
  );
  const data = Buffer.concat([
    cipher.update(JSON.stringify(connection), 'utf8'),
    cipher.final(),
  ]);
  await writeFile(
    env.NIGHTSCOUT_SESSION_FILE,
    JSON.stringify({
      iv: iv.toString('base64url'),
      tag: cipher.getAuthTag().toString('base64url'),
      data: data.toString('base64url'),
    }),
  );
}

before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'pump-sync-check-'));
  env = {
    BASAL_INSTINCT_SESSION_SECRET: 'test-secret',
    NIGHTSCOUT_SESSION_FILE: path.join(folder, 'session'),
  };
  server = createServer((request, response) => {
    response.statusCode = reply.status ?? 200;
    response.end(JSON.stringify(reply.records ?? []));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  siteUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await rm(folder, { recursive: true });
});

const runningFor = (status) => ({
  running: true,
  services: { app: status, db: status, tconnectsync: status },
});
const allRunning = runningFor('Up 5 hours');

async function check({ docker = allRunning, url = siteUrl, ...response }) {
  reply = response;
  await saveConnection({ siteUrl: url, token: 'test-token' });
  return checkPumpSync(env, { now: NOW, getDockerState: async () => docker });
}

test('says nothing when no pump is connected', async () => {
  await rm(env.NIGHTSCOUT_SESSION_FILE, { force: true });
  assert.equal(await checkPumpSync(env), null);
  await saveConnection({ disconnectedAt: new Date(NOW).toISOString() });
  assert.equal(await checkPumpSync(env), null);
});

test('accepts the usual one-hour delay', async () => {
  const result = await check({ records: minutesAgo(60) });
  assert.deepEqual(result, {
    state: 'ok',
    message: 'Newest is 60 minutes old.',
  });
});

for (const [name, setup, expected] of [
  ['Docker off', { docker: { running: false } }, /^Docker is off/],
  ...['Up 20 seconds', 'Up 5 minutes', 'Up About an hour'].map((status) => [
    `old data, ${status}`,
    { docker: runningFor(status), records: minutesAgo(3 * 24 * 60) },
    /3 days old.*still filling in/,
  ]),
  [
    'no data, Docker just started',
    { docker: runningFor('Up 5 minutes'), records: [] },
    /last 30 days.*still filling in/,
  ],
])
  test(`notes a gap that fills itself: ${name}`, async () => {
    const result = await check(setup);
    assert.equal(result.state, 'catchingUp');
    assert.match(result.message, expected);
  });

for (const [name, setup, expected] of [
  [
    'Nightscout stopped',
    { url: 'http://127.0.0.1:1' },
    /Docker is running, but Nightscout is not answering/,
  ],
  [
    'Nightscout stopped and no docker command',
    { url: 'http://127.0.0.1:1', docker: { missing: true } },
    /^Nightscout is not answering/,
  ],
  ['database error', { status: 500 }, /answered with an error \(500\)/],
  ['token refused', { status: 401 }, /refused the saved access token/],
  [
    'sync container stopped',
    {
      docker: {
        running: true,
        services: { app: 'Up 5 hours', db: 'Up 5 hours' },
      },
      records: minutesAgo(10),
    },
    /pump sync \(tconnectsync\) is stopped/,
  ],
  ['old data', { records: minutesAgo(23 * 24 * 60) }, /23 days old/],
  ['no data', { records: [] }, /no pump data from the last 30 days/],
])
  test(`reports a problem: ${name}`, async () => {
    const result = await check(setup);
    assert.equal(result.state, 'problem');
    assert.match(result.message, expected);
  });
