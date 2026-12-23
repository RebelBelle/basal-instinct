# Agent Guidance

Read this file before making changes. Project guidance lives in four root files only:

- **AGENTS.md** (this file): how to work in the code.
- **[PRODUCT.md](PRODUCT.md):** users, purpose, data sources and product boundaries.
- **[PLAN.md](PLAN.md):** the numbered roadmap and the Later list.
- **[DESIGN.md](DESIGN.md):** brand, visual language and voice.

Don't add other guidance `.md` files (engineering rules, setup notes, proof-of-concept write-ups) unless asked; add a section to the right root file instead. Generated references such as [docs/DESIGN_SYSTEM.generated.md](docs/DESIGN_SYSTEM.generated.md) and skills under `.claude/skills/` are the exceptions.

## Side Quests

- A side quest is an idea, gap, or issue found outside the current task (a bug, a discrepancy, an upstream limitation, a possible improvement). Do not fix it silently and do not bury it in a longer list or document.
- End each reply that finds one with a `Side quests` list: one line per item, what it is and where.
- Repeat the list of open side quests at the end of every later reply until each is resolved.
- "Tackle the side quest" means fix it now, leanly, as its own small change. "Defer the side quest" means add one line to the [PLAN.md](PLAN.md#later) Later list and drop it from the list.
- If a side quest turns out to need more than a small change, stop and say so before going further.

## Local Development

Basal Instinct uses React, Vite, and Lucide icons. From the repository root:

```bash
npm install
npm run dev
```

The dev server runs at http://localhost:5180 (override with `BASAL_INSTINCT_PORT`). It fails instead of switching ports when 5180 is taken.

Run `npm run check` before considering a change complete. It runs Prettier, ESLint, Stylelint, the design-system checks, the production build, and the UI checks. The UI checks (`npm run test:ui`, limits in `tests/ui/budgets.js`) load the home page, a mocked dashboard and the design-system page at four widths in both themes and fail on sideways overflow, WCAG 2.2 AA axe violations, tab stops without a visible focus style, and oversized images. Other commands are defined in `package.json`. Run `npm run audit:css` before a release or after a major redesign for a stricter stylesheet report.

For a design review, run `/ui-audit` (the project skill in `.claude/skills/ui-audit`) after finishing a new screen or before a release, not after every change. It runs one capped Impeccable critique on changed screens and reports at most five P0/P1 findings. Don't run Impeccable, Hallmark, and Tasteskill audits side by side. A mechanical issue (overflow, contrast, focus, image weight) belongs in `tests/ui/ui.spec.js`, not on an audit list.

### Connect live Dexcom Share data

1. Turn on Share in the Dexcom mobile app and configure at least one follower.
2. Add a long random `BASAL_INSTINCT_SESSION_SECRET` to `.env.local`.
3. Start the app, choose **Connect Dexcom**, and enter the credentials for the outside-US Dexcom account.

The integration is unofficial and unsupported. Credentials are submitted to the server and persisted in an encrypted, git-ignored local session file, not browser storage. Authentication failures are not automatically retried. The dashboard refreshes once per minute and marks old readings stale.

### Run Nightscout locally

The Nightscout, MongoDB, and tconnectsync containers are a Docker Compose project in the sibling `Nightscout` folder, outside this repository. It serves at `http://localhost:1337` and keeps data in the `mongo-data` volume (a bind mount breaks MongoDB on macOS). From that folder:

```bash
docker compose up -d
```

```bash
docker compose logs -f tconnectsync
```

`docker compose ps` checks that app, db, and tconnectsync are running; `docker compose down` stops them and keeps the data.

**Connect it to Basal Instinct:**

1. Open `http://localhost:1337`, then the hamburger menu → **Authentication**, and sign in with `API_SECRET`.
2. Open **Admin Tools** → **Subjects** → **Add new Subject**, name it (for example `basal-instinct`), give it the `readable` role, and copy its **Access Token**.
3. In Basal Instinct, open the wizard's pump step (or **Add Pump** in the Account Menu) and enter the URL and token. They are stored encrypted in the git-ignored `.nightscout-session.local` file.

**tconnectsync patches.** The Compose project mounts patched files from `tconnectsync-patches/` (see its README). Patches affect new uploads only; after `docker compose pull`, check they still match upstream before restarting.

- `process_basal.py` uploads `tempRate` and `profileBasalRate` with each Temp Basal entry, so the app shows the exact Temp Rate % instead of a `~` estimate.
- `process_bolus.py` also uploads `foodBolus` and `correctionBolus`, the pump's split of each standard bolus into meal and correction insulin, for the carb ratio and correction factor pattern. It is the pump's suggestion: on an Override bolus it doesn't add up to the insulin given. `backfill_bolus_split.py` adds it to older boluses, since a re-upload skips days already stored.
- `process_bolus.py` also uploads when each standard bolus was requested (`bolusStartedAt`; `created_at` is when it finished) and the `carbRatio` (g/u) and `correctionFactor` (mg/dL per u) the pump used. Boluses sent from the phone record neither setting, so the app looks those up in the synced profile. `process_device_status.py` uploads the pump's basal total since midnight (`pump.dailyTotalBasal`), which the insulin summary shows. `backfill_pump_values.py` adds all of these to older records.
- `process_device_status.py` uploads the pump's own insulin on board, recorded about every 10 minutes, as Nightscout device statuses (`pump.iob.iob`). It needs `DEVICE_STATUS` in the tconnectsync `--features`. `process_bolus.py` adds `insulinOnBoard` to each standard bolus: the pump's value when it finished, that bolus included. The app shows these values as they are; without them it shows no insulin on board. `backfill_insulin_on_board.py` adds both to older days.
- `event_class.py` routes `LidBolexActivated` to the bolus processor. `process_bolus.py` keeps the delivered Now amount, bolus request time, and meal carbs on the active extended-bolus record, alongside the planned Later amount and expected end. It skips the paired same-time standard-bolus entry; the completed record carries the Now metadata and carbs with the final Later delivery. The app marks the meal and bolus at request time, estimates only Later delivery while active, and counts the delivered Now amount. `backfill_extended_start.py` adds start and early-stop data to older entries.
- `raw_event.py` and `process_cgm_reading.py` store real times when the pump clock is off (daylight saving, travel), using the UTC time Tandem sends beside each pump time. Nothing needs updating when clocks change.
- `process_basal.py` also sends the last stored basal entry again, because its length was cut short when it was the newest.
- `update_profiles.py` dates a changed profile by the pump's own edit record, so settings changes show the day they were made, not the day the sync noticed them.

**Glucose history.** With the CGM paired to the pump, tconnectsync can upload readings as `sgv` entries (off by default). Preview a backfill from the date of your first pump upload, then run it again without `--pretend`:

```bash
docker compose exec tconnectsync python3 -u main.py --pretend --features CGM --start-date YYYY-MM-DD --end-date YYYY-MM-DD
```

Keep `--features CGM` alone so pump events aren't uploaded twice. Then add `CGM` to the tconnectsync `--features` in `docker-compose.yml` and run `docker compose up -d` so new readings keep arriving.

**Sync gaps.** Docker or the Mac being off is normal. The normal sync fetches yesterday and today; `catchup.py` in the Nightscout folder, run hourly by the `local.nightscout.catchup` LaunchAgent, adds everything older that is missing within an hour of Docker running, for a gap of any length. It never starts Docker, adds only missing records and logs to `catchup.log.local`. By hand: `python3 catchup.py [--from YYYY-MM-DD] [--dry-run]`. `launchctl bootout gui/$(id -u)/local.nightscout.catchup` turns it off.

- Tandem still has all of this pump's data, back to October 13, 2025 (checked December 22, 2026).
- Glucose comes from the pump, so stretches without a sensor session stay empty: September 7 to 12, October 13 to 20 and October 31 to November 1, 2026. Dexcom Share can't fill them, because it returns only the last 24 hours.
- The last basal record before a gap keeps the length it was stored with, up to 5 minutes short.
- If settings change more than once during a gap, only the final ones are stored. The pump's edit records (event 68) hold every segment's values after each edit, so the versions in between could be rebuilt.
- Don't fill gaps with `main.py --start-date`: it skips records older than the newest one stored in its range and stores wrong lengths at the day's edge.

**Health check.** `npm run pump:check` reports whether Docker, Nightscout and the pump sync are working. It also runs when the dev server starts, after each build, and when a Claude Code session starts in this folder. It only reads: it never starts or restarts anything, and never fails a build. It skips itself where `.env.local` doesn't have `ENABLE_NIGHTSCOUT=true`, such as GitHub and cloud sessions.

- Docker being off is normal. The check then prints a `Pump data note`, not a problem, because `catchup.py` fills the gap within about an hour of Docker running again. Old data gets the same note while Docker has only just started.
- When it prints `PUMP DATA PROBLEM`, something won't fix itself: tell the user before you continue. Don't start Docker or Nightscout yourself unless they ask.
- It runs only while someone works on the code, so a problem during a break shows up at the next session.

**Setup notes:**

- `INSECURE_USE_HTTP=true` is required; without it Nightscout redirects to HTTPS, which this setup doesn't serve.
- The web profile form loops when signed out. tconnectsync's first sync creates missing profiles anyway.
- The tconnectsync image is `linux/amd64` only. On Apple Silicon it runs under emulation with a harmless platform warning.
- Credentials (`TCONNECT_EMAIL`, `TCONNECT_PASSWORD`, `PUMP_SERIAL_NUMBER`, `API_SECRET`, `NS_SECRET`) live in a mode-600 `.env` in the Nightscout folder and reach `docker-compose.yml` through `${VAR}`. Never hard-code them.

## Configuration Over Hard-Coding

Avoid hard-coding user information, domain thresholds, product policy, repeated labels, visual state colors, environment settings, or other values likely to change.

- Put repeated domain values, thresholds, limits, units, and feature settings in shared configuration (`src/config/`).
- Read user-specific values (name, locale, time zone) from application state. Derive dates, greetings, and summaries from data and locale-aware formatters.
- Keep environment URLs, credentials, and deployment settings in environment configuration. Never commit secrets or personal data, including in fixtures and logs.
- Hard-coding is fine for stable standards, one-off layout details, and clearly marked sample fixtures. When a value gains a second consumer or becomes product policy, name it, move it to shared config or a token, update every consumer, and remove the duplicates.
- Before finishing, search for literals the change introduced. If one is user-specific, could change with requirements, or repeats a concept shown elsewhere, use a named shared value.

## Design System Source of Truth

[`src/styles/_tokens.scss`](src/styles/_tokens.scss) is the source of truth for the product's visual foundations. Use its existing tokens for color, typography, spacing, radii, shadows, borders, and motion before introducing any new value.

- Do not add one-off colors, font weights, font sizes, margins, padding values, radii, shadows, or timings in component styles.
- Do not create a component-specific token or a local alias of a global token when an existing token already expresses the same role.
- Treat the palette, type scale, and spacing scale as intentionally limited. New screens and components compose the established vocabulary.
- Add or change a foundational token only for a distinct, reusable need, keep it in `_tokens.scss`, and use it everywhere the role appears. A token with one consumer usually means the component should conform instead.
- When a design reference contains near-duplicate values, normalize them to the closest existing token.
- Prefer role tokens (`primary`, `surface`, `muted`, `danger`) over raw palette tokens.

## Styles

- Author SCSS as readable, Prettier-formatted source with alphabetized declarations. Nest related descendants and states without exceeding the configured nesting limit.
- `styles.scss` is one file split into numbered sections, listed at its top, that stand in for partials: shared pieces first, then one section per screen. Put a rule in the section it belongs to, with its responsive and reduced-motion overrides at the end of that section. A new screen or shared component gets a new section and a line in the list.
- Never edit or commit generated CSS or source maps; Vite produces production CSS in the ignored `dist/` directory.
- Name classes family first: `icon-metric`, `button-primary`, `card-*`, `skeleton-*`, not `metric-icon`. Stylelint enforces this. Don't add classes that need no styling or hook, and avoid broad selectors such as `.component svg`.

## Components

Before using Button, Card, Dialog, Input, or Dropdown, read [the generated component reference](docs/DESIGN_SYSTEM.generated.md). Contract data in `src/design-system/contracts/components.js` drives variants, selected lint checks, and the generated reference; `src/design-system/contracts/style-inputs.js` registers custom properties set from React. Run `npm run design-system:generate` after changing contracts or tokens; `npm run check` fails when the reference is stale.

The contracts are a small local subset inspired by [AINDF](https://github.com/0design/ai-native-design-framework/blob/03675a777d839074a07ab48ccb16c432ec7801fe/SPEC.md) (draft 0.1.0), not a conformant implementation. ESLint rejects statically known invalid variants and Dropdown states, empty Input labels, and invalid select children; it doesn't evaluate dynamic expressions or prop spreads, and runtime lookup rejects unsupported dynamic variants. The generator also fails on unresolved `var(--name)` references. None of this certifies accessible names, keyboard behavior, or contrast. Expand the contracts (schemas, MCP, generated types) only if they measurably reduce agent corrections.

- Every `<button>` declares `type`: `button` for controls, `submit` only for the button that submits its form.
- Loading is a real state. Never show empty states, zeros, or sample data while data is pending. Keep chrome visible, use content-shaped skeletons on the pending regions only, set `aria-busy` with short assistive text, respect reduced motion, and settle into an explicit success, empty, or error state.
- Sign-in and first connection live in onboarding or empty states. Account status, connection management, sign out, and disconnect live in the Account Menu, never in content, charts, or page footers.

## UI Copy

- Less is more. Say only what the user needs for the current state or next action. Keep menus action-oriented, and put privacy and data-handling details in onboarding or help, not routine menus.
- Title case for short labels: buttons, field labels, menu items, tabs, legends, option and variant names, short section titles, and their accessible names (`Time in Range`, `Username or Email`). Lowercase interior articles, coordinating conjunctions, and short prepositions.
- Sentence case for descriptive copy: helper text, placeholders, tooltips, status, loading and error messages.
- Error messages have no trailing period (`Enter a valid password`).
- Action buttons read Verb Object (`Connect Dexcom`, `Save Changes`), never `Submit` or `OK`. Value selectors, tabs, and icon-only buttons are exempt.
- Author casing in the source string. No `text-transform: capitalize`. Preserve brand names, units, user text, and other locales' conventions.
