# Basal Instinct

A calm, one-page glucose dashboard for people with Type 1 diabetes. It shows continuous glucose monitor (CGM) readings and insulin pump data on one timeline, with insights and patterns explained in plain language.

![Dashboard with a six-hour glucose chart, the current reading, Steady Days, a daily summary, and Patterns](docs/screenshots/dashboard.webp)

<sub>All screenshots use sample or synthetic data.</sub>

**Built with** React 19, Vite, Recharts, SCSS, Playwright, and axe-core.

> Basal Instinct is not a medical device. It has no alerts. Don't use it for treatment decisions.

## Contents

- [What It Does](#what-it-does)
- [Design](#design)
- [Data](#data)
- [Engineering](#engineering)
- [How I Build It](#how-i-build-it)
- [Run It](#run-it)

## What It Does

| Question                   | Answer in the app                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------ |
| Where am I now?            | Current reading, trend, recent change, and how old the reading is                    |
| What happened today?       | Glucose chart with meals, boluses, basal, sleep, exercise, and device changes        |
| Was today typical?         | Time in range, average, and GMI (an A1C estimate) for today or the last 7 to 90 days |
| What's going well?         | Steady Days: days in range, streaks, and a little confetti                           |
| What keeps happening?      | Patterns, each with a "Why we think this" explanation                                |
| What are my pump settings? | Your current settings, what changed, and how your glucose compared                   |

![Pointing along the glucose chart shows readings, basal, insulin on board, a cartridge change, and the rise after a meal](docs/screenshots/chart.webp)

## Design

**Soft life, sharp data.** Checking your glucose should feel calm. Friendly illustrations add warmth, and the numbers are easy to read. The design rules are in [DESIGN.md](DESIGN.md).

![Home page with an illustrated woman holding a small dog beside a sample glucose card](docs/screenshots/home.webp)

![Dashboard on a phone: current reading in light mode, insulin and carbs, and dark mode](docs/screenshots/mobile.webp)

- **Now comes first.** On a phone, you see your current reading before the chart.
- **Color never works alone.** Low, in range, and high each have their own color and a text label.
- **Honest labels.** Late readings are flagged. Missing data shows as a gap.
- **Warm voice.** Short, friendly sentences that stay calm on normal days.
- **One token source.** Color, type, spacing, and motion live in [`_tokens.scss`](src/styles/_tokens.scss), for both light and dark mode.

![The _tokens.scss color primitives beside the Colors table they produce, with light and dark values](docs/screenshots/code-tokens.webp)

The app also has a design system page at `/design-system`. It uses the same tokens and component contracts as the app.

![Design system page showing theme colors with their token names](docs/screenshots/design-system.webp)

## Data

![Data flow: the CGM feeds Dexcom Share and the insulin pump feeds Nightscout through tconnectsync. A local server reads both, then the app merges, summarizes, and detects patterns](docs/screenshots/data-flow.webp)

![Patterns card with a meal that landed in range and an evening high, with its explanation open](docs/screenshots/patterns.webp)

- **Two sources, two jobs.** Dexcom Share provides your current reading and the last 24 hours. Nightscout provides pump events and older glucose, which can arrive hours late.
- **Recorded values first.** The app calculates a value only when no source records it. [PRODUCT.md](PRODUCT.md#insulin-calculations-and-interpretation) lists every formula.
- **No guessing over gaps.** A summary appears only when the history covers the whole period. The app also flags low sensor wear.
- **No AI in the patterns.** Code finds each pattern and a fixed template describes it. No language model reads the data.
- **Observations, not advice.** Patterns never suggest an insulin dose, rate, or setting.
- **Efficient refresh.** The app loads 90 days at first, then checks only recent hours. A full reload every hour catches deletions and older backfills.

## Engineering

Every change has to pass `npm run check`:

| Check            | What it catches                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Prettier, ESLint | Formatting, code errors, and invalid component variants                                   |
| Stylelint        | Raw values, naming, and nesting                                                           |
| Design system    | Stale generated docs and broken token references                                          |
| 116 unit tests   | Glucose and insulin math, data merging, and pattern rules                                 |
| 46 UI tests      | Overflow, WCAG 2.2 AA violations, focus styles, image weight, and key dashboard behaviors |

The UI tests check pages at four screen widths, in light and dark mode.

**Privacy.** By default, the server listens only on your computer. It encrypts your credentials (AES-256-GCM) in files that Git ignores, and the browser never stores them. The app keeps no copy of health data.

```
src/
  components/     UI components
  config/         Thresholds, units, and feature settings
  lib/            Data merging, summaries, and pattern detection
  styles/         Design tokens and SCSS
  design-system/  Component contracts and the /design-system page
server/           Nightscout API and sync health check
tests/            Unit and UI tests
```

## How I Build It

I also use this project to learn how to work well with AI on a small codebase: where coding agents help, where they go wrong, and how to catch it.

1. **Plan.** Each feature starts in [PLAN.md](PLAN.md) with a problem, a definition of done, and recorded decisions.
2. **Build.** A coding agent opens a draft pull request that reuses existing components and tokens.
3. **Review.** I review the code, then the design, and merge only after both.
4. **Guard.** If a mistake can be caught automatically, it becomes a lint rule or a test.

Agents follow rules split by purpose: [AGENTS.md](AGENTS.md) for code, [PRODUCT.md](PRODUCT.md) for the product and data, and [DESIGN.md](DESIGN.md) for look and voice.

## Run It

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Open <http://localhost:5180> for the home page, or <http://localhost:5180/design-system>.

The dashboard needs a Dexcom account outside the US with Share turned on. Copy `.env.example` to `.env.local`, set `BASAL_INSTINCT_SESSION_SECRET` to a long random value, restart, then choose **Connect Dexcom**. Pump data is optional and needs your own Nightscout site. See [AGENTS.md](AGENTS.md#dexcom-and-nightscout-setup).

To run the checks:

```bash
npx playwright install chromium
npm run check
```

## Limitations

- Dexcom Share is an unofficial service and can stop working.
- Glucose is shown in mmol/L only, with a fixed target range of 3.9 to 10.0.
- Some pump details depend on local tconnectsync patches that are not in this repository.
- The app runs on your computer.

## License

All rights reserved. The code is published for viewing only. See [LICENSE](LICENSE).

Basal Instinct is not affiliated with Dexcom, Tandem Diabetes Care, or the Nightscout project.
