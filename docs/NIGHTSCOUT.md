Serves at `http://localhost:1337`. Data is stored in a named Docker volume
(`mongo-data`), not a bind mount, to avoid macOS filesystem permission issues with
MongoDB's WiredTiger storage engine.

Notes:

- `INSECURE_USE_HTTP=true` is required in the Nightscout env — without it, Nightscout
  redirects to HTTPS, which this local setup doesn't serve.
- The web UI's profile-creation form has a redirect-loop bug when unauthenticated;
  creating the initial profile via a direct `POST /api/v1/profile` call (using the
  SHA1 hash of `API_SECRET` in the `API-SECRET` header) avoids it. In practice,
  tconnectsync's first sync run also creates missing profiles automatically.
- Admin Tools (for creating `readable`-role tokens) live under the hamburger menu's
  "Authentication" link once logged in with `API_SECRET`, not a separate gear icon.
- tconnectsync's Docker image is `linux/amd64` only; on Apple Silicon it runs under
  emulation. This produces a harmless platform-mismatch warning on `docker compose up`
  and slightly slower startup — not worth pinning `platform: linux/amd64` unless it
  causes real problems.
- Credentials (`TCONNECT_EMAIL`, `TCONNECT_PASSWORD`, `PUMP_SERIAL_NUMBER`,
  `API_SECRET`) are supplied via a gitignored `.env` file in the Nightscout project
  folder, substituted into `docker-compose.yml` via `${VAR}` — never hardcoded in the
  committed file.

## Do not treat Nightscout as an account system

Users must bring an existing Nightscout site and a read-only token.

## Product direction

Nightscout is not a second CGM data source — Dexcom Share remains the primary
glucose feed. Nightscout's role is a pipe for insulin pump data (basal/bolus) via
tconnectsync, layered onto the Dexcom-powered chart. Glucose and pump/bolus data
are correlated in BasalInstinct's own code (`mergeTreatments`), not inside
Nightscout itself — Nightscout has no built-in AGP-style pattern detection, so
that work will happen in this app directly when it's picked up.
