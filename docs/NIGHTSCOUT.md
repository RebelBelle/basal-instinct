# Nightscout adapter status

Nightscout support is **partially validated**, tested locally against a Docker-based
Nightscout instance with synthetic data. It remains disabled by default and absent
from the UI pending the remaining checks below.

## What remains

* `src/lib/nightscoutApi.js`: browser adapter for status, connect, readings, and disconnect.
* `server/nightscoutApiPlugin.js`: lazily loaded server proxy with encrypted local credential storage.
* Normalization from Nightscout `sgv` records to the dashboard reading shape.

## Why it is still disabled

Local validation confirmed the core connect → read → disconnect flow works correctly
end-to-end. A few edge cases (auth failures, empty history, refresh behavior) haven't
been exercised yet, and no automated tests exist. Enabling the UI before those are
covered would risk shipping an unpolished error experience for real users.

## Validation log (2026-08-20/21)

Tested against a local Docker Nightscout instance (`nightscout/cgm-remote-monitor` +
`mongo:latest`), seeded with synthetic `sgv` entries via direct API POSTs. Full
connect/read/disconnect cycle exercised via a throwaway Node script driving the real
`src/lib/nightscoutApi.js` functions against the running dev server.

| Check | Status | Notes |
|---|---|---|
| Authentication failures | ⬜ Not tested | Need to confirm `connectNightscout()` fails cleanly with a bad token. |
| Empty history | ⬜ Not tested | Need to confirm `getNightscoutReadings()` returns `{ records: [], siteUrl }` gracefully when no data exists in range. |
| Unit conversion | ✅ Passed | 95/120/180 mg/dL correctly converted to 5.3/6.7/10.0 mmol/L. |
| Ordering | ✅ Passed | Readings correctly sorted ascending by timestamp. |
| Stale readings | ✅ Passed (partial) | A 3-hour-old reading was correctly fetched and returned; no separate "stale" UI treatment exists yet, since the UI entry point is still unrestored. |
| Refresh behavior | ⬜ Not tested | No polling/refresh logic has been exercised yet. |
| Disconnect cleanup | ✅ Passed | Session cookie cleared, `status` correctly reports `connected: false` afterward. |
| Connect / status lifecycle | ✅ Passed | `configured`/`connected` flags transition correctly across connect and disconnect. |

## How to validate further

1. Obtain a Nightscout site URL and a token with the `readable` role. Never use the master `API_SECRET`.
   - *For local testing, a Docker-based instance works well; see `dev/nightscout/docker-compose.yml`.*
2. Set `ENABLE_NIGHTSCOUT=true` and ensure `BASAL_INSTINCT_SESSION_SECRET` is configured.
3. Exercise `/api/nightscout/status`, `/connect`, `/readings`, and `/disconnect` against that site.
4. Verify authentication failures, empty history, unit conversion, ordering, stale readings, refresh behavior, and disconnect cleanup.
   - *Unit conversion, ordering, stale-data fetch, and disconnect cleanup confirmed locally — see validation log above.*
   - *Auth failures, empty history, and refresh behavior still need coverage.*
5. Add automated contract tests and restore a secondary UI entry only after the checks pass.

## Local dev environment

A disposable local Nightscout instance can be run via Docker for adapter testing:

```
cd dev/nightscout
docker compose up -d
```

Serves at `http://localhost:1337`. Data is stored in a named Docker volume
(`mongo-data`), not a bind mount, to avoid macOS filesystem permission issues with
MongoDB's WiredTiger storage engine.

Notes:
- `INSECURE_USE_HTTP=true` is required in the Nightscout env — without it, Nightscout
  redirects to HTTPS, which this local setup doesn't serve.
- The web UI's profile-creation form has a redirect-loop bug when unauthenticated;
  creating the initial profile via a direct `POST /api/v1/profile` call (using the
  SHA1 hash of `API_SECRET` in the `API-SECRET` header) avoids it.
- Admin Tools (for creating `readable`-role tokens) live under the hamburger menu's
  "Authentication" link once logged in with `API_SECRET`, not a separate gear icon.

## Do not treat Nightscout as an account system

Users must bring an existing Nightscout site and a read-only token.

## Product direction note

Nightscout is not expected to become a second CGM data source in the UI — Dexcom
Share remains the primary glucose feed. Nightscout's likely role is as a pipe for
insulin pump data (basal/bolus) via a syncer like `tconnectsync`, to be layered onto
the existing Dexcom-powered chart once that integration is explored.