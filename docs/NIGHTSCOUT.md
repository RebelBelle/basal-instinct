# Nightscout

## Run it locally

The local Nightscout, MongoDB, and tconnectsync containers are defined in a
Docker Compose project that lives outside this repository, in a sibling
`Nightscout` folder. From that folder:

```bash
docker compose up -d    # start (or restart after changes) in the background
docker compose ps       # check that app, db, and tconnectsync are running
docker compose logs -f tconnectsync   # watch pump syncs
docker compose down     # stop; data is kept in the mongo-data volume
```

## Exact Temp Rate percentage (tconnectsync patch)

Stock tconnectsync uploads only the delivered basal rate. The Compose project
mounts a patched `process_basal.py` from `tconnectsync-patches/` that also
uploads `tempRate` and `profileBasalRate` (u/hr) with each "Temp Basal" entry,
so Basal Instinct shows the exact Temp Rate % instead of a `~` estimate. The
patch only affects new uploads. After `docker compose pull` updates the image,
check the patch still matches upstream before restarting; see
`tconnectsync-patches/README.md` in that folder.

## Connect it to Basal Instinct

1. Open `http://localhost:1337`, then the hamburger menu → **Authentication**,
   and sign in with `API_SECRET`.
2. Open **Admin Tools** → **Subjects** → **Add new Subject**. Name it (for
   example `basal-instinct`), give it the `readable` role, and save.
3. Copy the subject's **Access Token**.
4. In Basal Instinct, open the connection wizard's pump step (or **Add Pump** in
   the profile menu) and enter `http://localhost:1337` and the token. They are
   stored encrypted in the git-ignored `.nightscout-session.local` file.

## Local setup notes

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
  `API_SECRET`, `NS_SECRET`) live in a `.env` file (mode 600) in the Nightscout
  folder and are substituted into `docker-compose.yml` via `${VAR}`; never
  hardcode them in the Compose file. That folder's `.gitignore` excludes `.env`
  in case it becomes a repository.

## Do not treat Nightscout as an account system

Users must bring an existing Nightscout site and a read-only token.

## Product direction

Nightscout is not a second CGM data source — Dexcom Share remains the primary
glucose feed. Nightscout's role is a pipe for insulin pump data (basal/bolus) via
tconnectsync, layered onto the Dexcom-powered chart. Glucose and pump/bolus data
are correlated in BasalInstinct's own code (`mergeTreatments`), not inside
Nightscout itself — Nightscout has no built-in AGP-style pattern detection, so
that work will happen in this app directly when it's picked up.
