# Agent Guidance

Read this file before making changes.

## Project Guidance

Project guidance lives in four root files only:

- **AGENTS.md** (this file): how to run, test and change the code.
- **[PRODUCT.md](PRODUCT.md):** users, purpose, boundaries, and what the data means and where it falls short.
- **[PLAN.md](PLAN.md):** the numbered roadmap and the Later list.
- **[DESIGN.md](DESIGN.md):** brand, visual language, voice and UI copy.

General coding, styling, accessibility and copy rules live in the global `~/.codex/AGENTS.md`. This file holds only what is specific to this project.

Don't add other guidance `.md` files (engineering rules, setup notes, proof-of-concept write-ups) unless asked; add a section to the right root file instead. Generated references such as [docs/DESIGN_SYSTEM.generated.md](docs/DESIGN_SYSTEM.generated.md) and skills under `.claude/skills/` are the exceptions.

### Side Quests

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

### Configuration

- Repeated domain values, thresholds, limits, units, and feature settings live in `src/config/`.
- User-specific values (name, locale, time zone) come from application state. Derive dates, greetings, and summaries from data and locale-aware formatters.
- Never commit health data, including in fixtures and logs. Sample fixtures are synthetic and marked as such.

## Build and Test Commands

Run `npm run check` before considering a change complete. It runs Prettier, ESLint, Stylelint, the design-system checks, the production build, and the UI checks. The UI checks (`npm run test:ui`, limits in `tests/ui/budgets.js`) load the home page, a mocked dashboard and the design-system page at four widths in both themes and fail on sideways overflow, WCAG 2.2 AA axe violations, tab stops without a visible focus style, and oversized images. Other commands are defined in `package.json`. Run `npm run audit:css` before a release or after a major redesign for a stricter stylesheet report.

For a design review, run `/ui-audit` (the project skill in `.claude/skills/ui-audit`) after finishing a new screen or before a release, not after every change. It runs one capped Impeccable critique on changed screens and reports at most five P0/P1 findings. Don't run Impeccable, Hallmark, and Tasteskill audits side by side. A mechanical issue (overflow, contrast, focus, image weight) belongs in `tests/ui/ui.spec.js`, not on an audit list.

## Dexcom and Nightscout Setup

What each source provides, and its limits, is in [PRODUCT.md](PRODUCT.md#data-sources).

### Connect Dexcom Share

1. Turn on Share in the Dexcom mobile app and configure at least one follower.
2. Add a long random `BASAL_INSTINCT_SESSION_SECRET` to `.env.local`.
3. Start the app, choose **Connect Dexcom**, and enter the credentials for the outside-US Dexcom account.

### Run Nightscout Locally

The Nightscout, MongoDB, and tconnectsync containers are a Docker Compose project in the sibling `Nightscout` folder, outside this repository. It serves at `http://localhost:1337` and keeps data in the `mongo-data` volume (a bind mount breaks MongoDB on macOS). From that folder:

```bash
docker compose up -d
```

```bash
docker compose logs -f tconnectsync
```

`docker compose ps` checks that app, db, and tconnectsync are running; `docker compose down` stops them and keeps the data.

Connect it to Basal Instinct:

1. Open `http://localhost:1337`, then the hamburger menu → **Authentication**, and sign in with `API_SECRET`.
2. Open **Admin Tools** → **Subjects** → **Add new Subject**, name it (for example `basal-instinct`), give it the `readable` role, and copy its **Access Token**.
3. In Basal Instinct, open the wizard's pump step (or **Add Pump** in the Account Menu) and enter the URL and token. They are stored encrypted in the git-ignored `.nightscout-session.local` file.

Setup notes:

- `INSECURE_USE_HTTP=true` is required; without it Nightscout redirects to HTTPS, which this setup doesn't serve.
- The web profile form loops when signed out. tconnectsync's first sync creates missing profiles anyway.
- The tconnectsync image is `linux/amd64` only. On Apple Silicon it runs under emulation with a harmless platform warning.
- Credentials (`TCONNECT_EMAIL`, `TCONNECT_PASSWORD`, `PUMP_SERIAL_NUMBER`, `API_SECRET`, `NS_SECRET`) live in a mode-600 `.env` in the Nightscout folder and reach `docker-compose.yml` through `${VAR}`. Never hard-code them.

## Docker and Sync Maintenance

### tconnectsync Patches

The Compose project mounts patched files from `tconnectsync-patches/`. Its README says what each file changes, how to apply an edit, and which backfill script adds a new field to older records. What the added fields mean is in [PRODUCT.md](PRODUCT.md#pump-data-semantics).

- Patches affect new uploads only. A re-upload skips days already stored, so older records need the backfill script.
- After `docker compose pull`, check that the patches still match upstream before restarting.
- The tconnectsync `--features` need `DEVICE_STATUS` for the pump's basal total and insulin on board.

### Glucose History

With the CGM paired to the pump, tconnectsync can upload readings as `sgv` entries (off by default). Preview a backfill from the date of your first pump upload, then run it again without `--pretend`:

```bash
docker compose exec tconnectsync python3 -u main.py --pretend --features CGM --start-date YYYY-MM-DD --end-date YYYY-MM-DD
```

Keep `--features CGM` alone so pump events aren't uploaded twice. Then add `CGM` to the tconnectsync `--features` in `docker-compose.yml` and run `docker compose up -d` so new readings keep arriving.

### Sync Gaps

The normal sync fetches yesterday and today. `catchup.py` in the Nightscout folder, run hourly by the `local.nightscout.catchup` LaunchAgent, adds everything older that is missing. It never starts Docker, adds only missing records and logs to `catchup.log.local`.

- By hand: `python3 catchup.py [--from YYYY-MM-DD] [--dry-run]`.
- To turn it off: `launchctl bootout gui/$(id -u)/local.nightscout.catchup`.
- Don't fill gaps with `main.py --start-date`: it skips records older than the newest one stored in its range and stores wrong lengths at the day's edge.

### Health Check

`npm run pump:check` reports whether Docker, Nightscout and the pump sync are working. It also runs when the dev server starts, after each build, and when a Claude Code session starts in this folder. It only reads: it never starts or restarts anything, and never fails a build. It skips itself where `.env.local` doesn't have `ENABLE_NIGHTSCOUT=true`, such as GitHub and cloud sessions.

- `Pump data note`: nothing to do. Docker is off or has only just started, which is normal, and the gap fills itself.
- `PUMP DATA PROBLEM`: something won't fix itself. Tell the user before you continue. Don't start Docker or Nightscout yourself unless they ask.
- It runs only while someone works on the code, so a problem during a break shows up at the next session.

## SCSS Conventions

- `styles.scss` is one file split into numbered sections, listed at its top, that stand in for partials: shared pieces first, then one section per screen. Put a rule in the section it belongs to, with its responsive and reduced-motion overrides at the end of that section. A new screen or shared component gets a new section and a line in the list.
- Vite produces production CSS in the ignored `dist/` directory. Never edit or commit it.
- Name classes family first: `icon-metric`, `button-primary`, `card-*`, `skeleton-*`, not `metric-icon`. Stylelint enforces this, the alphabetized declarations and the nesting limit. Don't add classes that need no styling or hook, and avoid broad selectors such as `.component svg`.

## Design System Implementation

[`src/styles/_tokens.scss`](src/styles/_tokens.scss) is the source of truth for color, typography, spacing, radii, shadows, borders, and motion. Use this project's existing palette, type scale and spacing scale, and prefer its role tokens (`--primary`, `--surface`, `--muted`, `--danger`) over raw palette tokens.

Before using Button, Card, Dialog, Input, or Dropdown, read [the generated component reference](docs/DESIGN_SYSTEM.generated.md). Contract data in `src/design-system/contracts/components.js` drives variants, selected lint checks, and the generated reference; `src/design-system/contracts/style-inputs.js` registers custom properties set from React. Run `npm run design-system:generate` after changing contracts or tokens; `npm run check` fails when the reference is stale.

The contracts are a small local subset inspired by [AINDF](https://github.com/0design/ai-native-design-framework/blob/03675a777d839074a07ab48ccb16c432ec7801fe/SPEC.md) (draft 0.1.0), not a conformant implementation. ESLint rejects statically known invalid variants and Dropdown states, empty Input labels, and invalid select children; it doesn't evaluate dynamic expressions or prop spreads, and runtime lookup rejects unsupported dynamic variants. The generator also fails on unresolved `var(--name)` references. None of this certifies accessible names, keyboard behavior, or contrast. Expand the contracts (schemas, MCP, generated types) only if they measurably reduce agent corrections.
