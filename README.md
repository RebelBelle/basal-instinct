# Basal Instinct

A calm, one-page glucose dashboard for people with Type 1 diabetes. It turns dense device data into something you can read at a glance, and brings product design, data work, and code together in one project.

![Dashboard in light and dark mode, with a six-hour glucose chart, the current reading, and Steady Days](docs/screenshots/dashboard.webp)

<sub>All screenshots use sample or synthetic data.</sub>

> Basal Instinct is not a medical device. It has no alerts. Don't use it for treatment decisions.

## Contents

- [What It Does](#what-it-does)
- [Design](#design)
- [Data](#data)
- [Engineering](#engineering)
- [Run It](#run-it)
- [Working With AI Agents](#working-with-ai-agents)

## What It Does

Type 1 diabetes has a say in almost everything you do: how much insulin to take, what to eat, when to exercise, and how to pack for a trip. You make these decisions all day, every day. Your continuous glucose monitor (CGM) shows your glucose readings. Your insulin pump calculates doses and delivers insulin around the clock, based on your settings and, on automated pumps, your CGM readings. In the end they're still two separate devices; each one only tells part of the full story.

Basal Instinct is a read-only web app that runs on your computer and brings your glucose and insulin data together in harmony, so you can see how one shapes the other. Check your glucose now, understand what led up to it, and discover the patterns that keep repeating.

The app answers everyday questions, including:

| Question                   | Answer in the app                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------ |
| Where am I now?            | Current glucose reading and trend                                                                      |
| What happened today?       | Highs and lows, manual and automatic boluses, basal rate changes, sleep, and exercise                  |
| Was today typical?         | Time in range, average, and GMI (an A1C estimate) for today or the last 7 to 90 days                   |
| What's going well?         | Steady Days: days in range, streaks, and a little confetti!                                            |
| What keeps repeating?      | Deterministic patterns, each with a "Why we think this" explanation                                    |
| What are my pump settings? | Your active insulin profile, including basal rates, carb ratios, and correction factors by time of day |

![Pointing along the glucose chart shows readings, basal, insulin on board, a cartridge change, and the rise after a meal](docs/screenshots/chart.webp)

## Design

The brief: fresh, clean, and approachable. A modern wellness look that is calm, encouraging, and a little feminine, so checking your glucose doesn't feel clinical.

- **Warm and soft.** Rounded cards, soft shadows, and blush, aqua, and lilac washes over warm white, with plum ink, berry rose, and orchid.
- **A clear type hierarchy.** Outfit headings set bold against thin lead-ins, with Figtree for everything else.
- **Now comes first.** On a phone, you see your current reading before the chart.
- **Color never works alone.** Low, in range, and high each have their own color and a text label.
- **Honest labels.** Late readings are flagged. Missing data shows as a gap.
- **Friendly voice.** Short sentences, illustrated scenes, and small celebrations for steady days.
- **One token source.** Color, type, spacing, and motion live in [`_tokens.scss`](src/styles/_tokens.scss), for both light and dark mode.
- **A living design system.** `/design-system` shows the app's real components in their different states, with usage code. It reads the same tokens and contracts as the app, so the docs can't quietly drift.

The full rules are in [DESIGN.md](DESIGN.md).

<p align="center">
  <a href="docs/screenshots/home.webp"><img src="docs/screenshots/home.webp" width="405" alt="Home page with an illustrated woman holding a small dog beside a sample glucose card"></a>
  <a href="docs/screenshots/mobile.webp"><img src="docs/screenshots/mobile.webp" width="405" alt="Dashboard on a phone: current reading in light mode, insulin and carbs, and dark mode"></a>
</p>
<p align="center">
  <a href="docs/screenshots/code-tokens.webp"><img src="docs/screenshots/code-tokens.webp" width="405" alt="The _tokens.scss color primitives beside the Colors table they produce, with light and dark values"></a>
  <a href="docs/screenshots/design-system.webp"><img src="docs/screenshots/design-system.webp" width="405" alt="Typography page of the design system, showing the typefaces and text styles with their tokens"></a>
</p>

## Data

A clear chart starts with data you can trust. Basal Instinct shows every reading just as it was recorded. Every pattern the app uncovers comes with the numbers behind it, so you can see for yourself.

- **Two data sources, two jobs.** Dexcom Share provides your current reading and the last 24 hours. Nightscout provides pump events and older glucose, which can arrive hours late.
- **Formulas only when needed.** The app calculates a value only when no source records it. [PRODUCT.md](PRODUCT.md#insulin-calculations-and-interpretation) lists every formula, such as GMI, time in range, and sensor wear.
- **Every dose counted once.** The pump records an extended bolus in two parts, and the app knows they belong together.
- **No guessing over gaps.** A summary appears only when the history covers the whole period. The app also flags low sensor wear.
- **Deterministic patterns, no AI.** The same data always gives the same result. Code finds each pattern using fixed rules, and a template describes it. No language model reads the data.
- **Observations, not advice.** Patterns never suggest an insulin dose, rate, or setting.
- **Efficient refresh.** The app loads 90 days at first, then checks only recent hours. A full reload every hour catches deletions and older backfills.

![Data flow: the CGM feeds Dexcom Share and the insulin pump feeds Nightscout through tconnectsync. A local server reads both, then the app merges, summarizes, and detects patterns](docs/screenshots/data-flow.webp)

![Patterns card with a meal that landed in range and an evening high, with its explanation open](docs/screenshots/patterns.webp)

## Engineering

Built with React 19, Vite, Recharts, SCSS, Playwright, and axe-core.

How the code is written:

- **Reuse before adding.** Extend an existing component or pattern first. Each change stays as small as it can.
- **Tokens only.** Color values live in the token files. Components use roles such as `--primary`, never a raw color.
- **One home per rule.** Thresholds, units, and shared labels live in config. Totals are derived from source data.
- **Readable CSS.** Family-first class names, such as `button-primary`, shallow nesting, and alphabetized declarations, enforced by Stylelint.
- **Accessible by default.** Semantic HTML, keyboard access, visible focus, reduced motion, and WCAG 2.2 AA as the target.
- **Honest states.** Loading, empty, and error each look different. Sample data never stands in for real data.

Every change has to pass `npm run check`:

| Check            | What it catches                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Prettier, ESLint | Formatting, code errors, and invalid component variants                                   |
| Stylelint        | Raw values, naming, and nesting                                                           |
| Design system    | Stale generated docs and broken token references                                          |
| Unit tests       | Glucose and insulin math, data merging, and pattern rules                                 |
| UI tests         | Overflow, WCAG 2.2 AA violations, focus styles, image weight, and key dashboard behaviors |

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
AGENTS.md         Code rules for coding agents
PRODUCT.md        What the app does and what the data means
DESIGN.md         Look and voice
PLAN.md           Roadmap and decisions
```

## Run It

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Open <http://localhost:5180> for the home page, or <http://localhost:5180/design-system>.

The dashboard needs a Dexcom account outside the US with Share turned on. Copy `.env.example` to `.env.local`, set `BASAL_INSTINCT_SESSION_SECRET` to a long random value, restart, then choose **Connect Dexcom**. Pump data is optional and off by default. To add it, set `ENABLE_NIGHTSCOUT=true` in `.env.local`, restart, and connect your own Nightscout site. See [AGENTS.md](AGENTS.md#dexcom-and-nightscout-setup).

To run the checks:

```bash
npx playwright install chromium
npm run check
```

A few things to know:

- Basal Instinct runs on your own computer.
- For now, glucose is shown in mmol/L, with a target range of 3.9 to 10.0.
- Live readings come through Dexcom Share, an unofficial service that could change or stop.

## Working With AI Agents

I direct coding agents the way I would direct a small team: written rules, small pull requests, and review at every step. This project is also where I learn where agents help, where they go wrong, and how to catch it.

1. **Plan.** Each feature starts in [PLAN.md](PLAN.md) with the problem, the data limits, a definition of done, and recorded decisions.
2. **Explore.** I start by studying how other products solve the same problem, inside health and out, and work out why the best ones work. Then I compare a few directions in Claude Design, using a library synced with the app's own tokens. By the time I choose one, it already speaks the app's visual language, so little gets lost between design and code.
3. **Build.** A coding agent opens a draft pull request that reuses existing components and tokens.
4. **Review.** I review the code by hand, and the agent works through my comments. When it's quicker, I push the fix myself. Then I audit the UI in the browser, looking for the inconsistencies and edge cases that automated tests miss. By the time a feature is merged, the agent and I have both vetted it.
5. **Automate.** If I have to tell the agent something more than once, I build it into the project: a rule in a guidance file, a lint check, an npm command, or a custom skill. Each feature makes the next one faster to build, and my reviews stay focused on what needs human judgment.

I periodically run deeper audits to catch anything that has drifted or been overlooked as the project grows:

- **Security:** leaked secrets, git history, unsafe configuration, and vulnerable dependencies. Findings are reported first and fixed only once I approve them.
- **UI:** a design critique of the screens that changed, with findings ranked by priority so the biggest problems get fixed first.
- **Accessibility:** reviews of keyboard use, contrast, and screen sizes, on top of the axe checks in the UI tests.

<sub>All rights reserved. The code is published for viewing only. See [LICENSE](LICENSE). Basal Instinct is not affiliated with Dexcom, Tandem Diabetes Care, or the Nightscout project.</sub>
