# Nightscout adapter status

Nightscout support is dormant and unvalidated. It is intentionally absent from the UI and disabled on the server by default.

## What remains

- `src/lib/nightscoutApi.js`: browser adapter for status, connect, readings, and disconnect.
- `server/nightscoutApiPlugin.js`: lazily loaded server proxy with encrypted local credential storage.
- Normalization from Nightscout `sgv` records to the dashboard reading shape.

## Why it is disabled

The project does not currently have access to a real Nightscout site. Shipping an untested health-data connection would make the interface less trustworthy.

## How to validate later

1. Obtain a Nightscout site URL and a token with the `readable` role. Never use the master `API_SECRET`.
2. Set `ENABLE_NIGHTSCOUT=true` and ensure `BASAL_INSTINCT_SESSION_SECRET` is configured.
3. Exercise `/api/nightscout/status`, `/connect`, `/readings`, and `/disconnect` against that site.
4. Verify authentication failures, empty history, unit conversion, ordering, stale readings, refresh behavior, and disconnect cleanup.
5. Add automated contract tests and restore a secondary UI entry only after the checks pass.

Do not treat Nightscout as an account system. Users must bring an existing Nightscout site and a read-only token.
