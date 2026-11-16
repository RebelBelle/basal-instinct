# Agent Guidance

All development agents working in this repository must follow [docs/ENGINEERING_RULES.md](docs/ENGINEERING_RULES.md).

In particular, avoid hard-coding user information, domain thresholds, product policy, repeated labels, visual state colors, environment settings, or other values likely to change. Prefer shared configuration, semantic tokens, application state, and locale-aware formatters.

## Side Quests

- A side quest is an idea, gap, or issue found outside the current task (a bug, a discrepancy, an upstream limitation, a possible improvement). Do not fix it silently and do not bury it in a longer list or document.
- End each reply that finds one with a `Side quests` list: one line per item, what it is and where.
- Repeat the list of open side quests at the end of every later reply until each is resolved.
- "Tackle the side quest" means fix it now, leanly, as its own small change. "Defer the side quest" means add one line to the [PRODUCT.md](PRODUCT.md#other-ideas) Other ideas list and drop it from the list.
- If a side quest turns out to need more than a small change, stop and say so before going further.

## Local Development

Basal Instinct uses React, Vite, and Lucide icons. From the repository root:

```bash
npm install
npm run dev
```

The dev server runs at http://localhost:5180 (override with `BASAL_INSTINCT_PORT`). It fails instead of switching ports when 5180 is taken.

Run `npm run check` for the configured lint, stylesheet, design-system, production-build, and UI checks. The UI checks (`npm run test:ui`, limits in `tests/ui/budgets.js`) load the home page and a mocked dashboard at four widths in both themes and fail on sideways overflow, WCAG 2.2 AA axe violations, tab stops without a visible focus style, and oversized images. Other commands are defined in `package.json`.

For a design review, run `/ui-audit` (the project skill in `.claude/skills/ui-audit`) after finishing a new screen or before a release, not after every change. It runs one capped Impeccable critique on changed screens and reports at most five P0/P1 findings. Don't run Impeccable, Hallmark, and Tasteskill audits side by side. A mechanical issue (overflow, contrast, focus, image weight) belongs in `tests/ui/ui.spec.js`, not on an audit list.

### Connect live Dexcom Share data

1. Turn on Share in the Dexcom mobile app and configure at least one follower.
2. Add a long random `BASAL_INSTINCT_SESSION_SECRET` to `.env.local`.
3. Start the app, choose **Connect Dexcom**, and enter the credentials for the outside-US Dexcom account.

The integration is unofficial and unsupported. Credentials are submitted to the server and persisted in an encrypted, git-ignored local session file, not browser storage. Authentication failures are not automatically retried. The dashboard refreshes once per minute and marks old readings stale. See [PRODUCT.md](PRODUCT.md) for supported data sources and product boundaries.

## UI Label Capitalization

Use title case for short UI labels, such as `Text Input` and `Reload Button`, across the product and design-system examples. Keep descriptive sentences in sentence case and preserve brand names, units, and localized text. Follow the reusable [UI-label capitalization rule](docs/ENGINEERING_RULES.md#use-title-case-for-ui-labels).

## Design System Source of Truth

[`src/styles/_tokens.scss`](src/styles/_tokens.scss) is the source of truth for the product's visual foundations. Use its existing tokens for color, typography, spacing, radii, shadows, borders, and motion before introducing any new value.

- Do not add one-off colors, font weights, font sizes, margins, padding values, or similar visual constants in component styles.
- Do not create a component-specific token when an existing token or scale step already expresses the same role.
- Treat the palette, type scale, and spacing scale as intentionally limited. New screens and components should compose the established vocabulary, not expand it by default.
- Add or change a foundational token only when it represents a distinct, reusable need that the current system cannot express. Keep that decision centralized in `_tokens.scss` and use the token everywhere the role appears.
- When a design reference contains near-duplicate values, normalize them to the closest existing token instead of importing the inconsistency.
- Preserve semantic meaning: prefer role tokens over raw palette tokens where a role token exists.

The design system will continue to evolve, but expansion must be deliberate and centralized. Consistency across the product takes priority over locally matching an isolated component or mockup.

Author SCSS as readable, Prettier-formatted source. Use clear nesting for related component descendants and states without exceeding the configured nesting limit. Never edit or commit generated CSS or source maps; Vite produces minified production CSS in the ignored `dist/` directory.

Product and design context is documented in [PRODUCT.md](PRODUCT.md).

## Component contracts proof of concept

Before using Button, Card, Dialog, Input, or Dropdown, read [the generated component reference](docs/DESIGN_SYSTEM.generated.md). Contract data in `src/design-system/contracts/components.js` drives variants, selected lint checks, and generated documentation. Run `npm run design-system:generate` after changing contracts or tokens. See [scope and limitations](docs/AINDF_POC.md).
