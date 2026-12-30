---
name: Basal Instinct
description: A calm, legible glucose dashboard for understanding the day at a glance.
---

# Design System: Basal Instinct

## How This Document Works

This file records intent: the principles and rules behind the design. It never copies values, so it doesn't need regenerating.

- **Values** live in [`src/styles/_tokens.scss`](src/styles/_tokens.scss).
- **The Colors page** on the design-system page is generated from the color maps in `_tokens.scss`, before every `npm run dev` and `npm run build`.
- **Component contracts and the token list** are generated into [`docs/DESIGN_SYSTEM.generated.md`](docs/DESIGN_SYSTEM.generated.md).
- **`npm run check`** fails if the generated reference is stale, or if this file names a token that no longer exists.

Name tokens here in backticks, such as `--primary`, so the check can find them.

## Claude Design

The `sync-tokens` skill reads this section. Values flow one way: code, then the design system, then the canvas.

- **Token sources:** [`src/styles/_tokens.scss`](src/styles/_tokens.scss), [`src/styles/_mixins.scss`](src/styles/_mixins.scss)
- **Design system and canvas:** links are in the git-ignored `design-links.local`

The canvas's System page is a current-state snapshot of what the repo has built: `sync-tokens` keeps it in step with the code. Its Explorations page holds ideas, with proposed tokens kept in `proposed-tokens.css` until they are added to `_tokens.scss`.

Mockups are inspiration only. Build with existing components and `_tokens.scss`, never the mockup's markup or inline styles. If a mockup's values disagree with `_tokens.scss`, `_tokens.scss` wins.

## Brand

**Basal Instinct is a calm companion for living with type 1 diabetes.** It talks like a friend who's good with numbers: warm, plain-spoken, never alarmed, and never certain where it can't be.

### Visual Signature: Fresh, Clean, and Approachable

A modern wellness look that is calm, encouraging, and a little feminine. Hand-drawn scenes of Xtina's everyday life carry the warmth. The data stays crisp and exact.

- **Bloom palette.** Warm white under blush, aqua, and lilac washes, deep plum ink (`--ink`), a berry-rose `--primary`, an orchid `--secondary`, and the coral-to-orchid `--gradient-brand` saved for brand moments.
- **One number at a time.** A big reading in heavy tabular numerals, with its unit and trend pill on the same line.
- **Clear hierarchy.** Heavy headings, thin lead-ins and lead paragraphs, and quiet secondary text. Contrast in weight and color does the organizing.
- **Honest labels.** Late readings are flagged, and gaps in the data stay gaps.

### Voice

- "Let's," not "you must." Short sentences and concrete facts.
- Talk to the user as "you" ("You spent 5% of your evenings below 3.9"), never about their data in the third person ("Evenings spend 5% below 3.9").
- Insights use the past tense. Use the present only for something still going on ("has been your toughest stretch so far", "these are estimates").
- Plain words over clinical ones. No medical promises, no alarm for normal days.

### Anti-references

- Cold clinical dashboards and cluttered analytics suites.
- Alarm-heavy visuals that make normal monitoring feel urgent.
- Childish wellness styling.
- Old-fashioned healthcare teal: flat, greyed, and institutional.

## Design Principles

1. **Reduce anxiety.** Present urgent information clearly without making normal monitoring feel alarming.
2. **Make now unmistakable.** Current glucose, trend, freshness, and target relationship should be immediately understandable.
3. **Reveal complexity progressively.** Keep the default view quiet, with deeper context available when the user seeks it.
4. **Communicate uncertainty honestly.** Separate measurements, estimates, and agent-generated interpretations.
5. **Keep health data human.** Use warm, direct language and meaningful context instead of clinical density.
6. **Build with one visual language.** Compose screens from the shared color, type, spacing, shape, elevation, and motion system. Prefer consistency and recognizable patterns over one-off styling or unnecessary visual variety.

## Colors

Tokens are layered. Primitive colors are named hues with no job (`--rose`, `--orchid`, `--gold`). Roles give a hue its job: theme roles (`--primary`, `--success`, `--danger`, `--warning`, `--info`) and feature colors (`--reward`, `--basal`, `--basal-temp`). Every role points at a primitive, so changing a hue happens in one place. Components use the most specific role available, never a primitive; `npm run check` fails if a primitive appears outside `_tokens.scss`. Tints live only on roles, such as `--reward-soft`, the reward tint behind streaks and wins.

Every foundation color lives in a Sass map in `_tokens.scss`: `$primitive-colors`, `$theme-colors` (Bootstrap-style roles, in display order), `$feature-colors`, and `$neutrals`. Each entry becomes a custom property and a swatch on the Colors page; theme colors are lifted for dark mode and get a `-soft` tint automatically. A token that only says how a component uses a color, such as `--focus-ring` or `--skeleton-base`, stays a plain property under Usage in the same file, so it never joins the Colors page. To make a color part of the design system, add it to a map; nothing else needs listing.

- **Brand.** The coral-to-orchid `--gradient-brand` is a deliberate, long-standing choice. Orchid, `--secondary`, is the brand color (logo, step numbers). Brand surfaces such as the avatar use the gradient. Brand color never reads as a reading: rose and orchid sit far from the state hues, and coral leans pink, away from the orange-leaning red for lows. It stays light and vibrant by choice, so white text on it sits below 4.5:1; don't deepen it for contrast.
- **Logo.** The logo is a fixed mark: Inter at `--font-weight-brand` in `--font-family-brand`, on an icon with `--border-radius-brand`. Theme changes to type or radii never touch it.
- **Glucose states.** Each state has exactly one color, used for the big reading, chart marks, legend, and day tracks alike: `--success` in range, `--warning` high, `--danger` low. No darker "ink" variants. A stat or bar takes its color from a `.tone-*` class, and bars run from that color to its softer partner. Time in range is green at the goal, orange from halfway, and red below. Low and high readings always pair color with visible text, so state never relies on color alone.
- **Text.** `--ink` is for anything that must be read. `--muted` is for secondary details such as times, units, axis ticks, and the footer; it is lighter than 4.5:1 on purpose, so it steps back. Don't add another gray.
- **Calculated variants.** Lighter, softer, or darker versions come from a formula (`color-mix()` or a lightness step from the base token), never a hand-picked value. The `*-soft` tokens are the model: a 10% tint of a role, such as `--primary-soft` for selected states. Add one only when something uses it, and delete any color nothing uses.
- **Text on fills.** `--on-brand` is the text color on brand fills such as primary buttons and the avatar.

## Dark Mode

Every color token is one `light-dark()` pair, so components never need a dark-mode override. The header toggle sets `data-theme`; until it's used, the page follows the system setting.

Dark values come from formulas in [`src/styles/_mixins.scss`](src/styles/_mixins.scss), not a second palette. Choose the function by what the color does:

| If the color is…                                            | Use      | Why                                         |
| ----------------------------------------------------------- | -------- | ------------------------------------------- |
| A neutral or background: page, text, borders, the page wash | `flip()` | Light becomes dark and dark becomes light   |
| A mark drawn on the page: text, icons, chart lines, status  | `lift()` | It must stand out from a dark page          |
| A fill with text on top: buttons, avatar                    | nothing  | White text on it must keep passing contrast |
| Built from another token with `var()` or `color-mix()`      | nothing  | It follows its source automatically         |

Theme colors are marks, so the `$theme-colors` loop lifts them; never wrap a map value in `lift()` yourself. Brand colors never change in dark mode: `--gradient-brand` is built from primitives, which are never lifted. Text needs 4.5:1 and marks 3:1 against the surfaces they sit on, in both modes.

## Elevation

Depth comes from tonal layering, a soft shadow, and a hairline edge on cards.

- **Page.** `--surface` under the `--gradient-surface` wash.
- **Raised.** Cards, the header, and controls also use `--surface`, separated from the page by the wash and a shadow. Cards add `--border-hairline`.
- **Shadows.** One three-step scale: `--shadow-sm` for chips and thumbs, `--shadow-md` for buttons and menus, `--shadow-lg` for cards, tooltips, and floating badges. Each step pairs a close contact shadow with a wide soft haze. `--shadow-color` is a faint rose in light mode and dark in dark mode; it is never lighter than the surface, since a light shadow reads as a glow.
- **Highlights.** Decorative light edges, such as the hero bubbles, use `--highlight`, which stays light in both modes.
- **Floating.** Tooltips invert: an `--ink` bubble with `--surface` text, so they separate from any surface.

## Typography

One type ratio drives every size. Use the six roles and choose the closest one instead of adding a size. Stylelint rejects raw `font-size` values.

Two faces split the work. `--font-family-heading` (Outfit) sets headings and headline numbers, where its thin and heavy weights sit far apart. `--font-family-body` (Figtree) sets everything else, including units and details next to a headline number, because its tall lowercase stays readable at small sizes.

Weights build hierarchy: `--font-weight-display` for the page h1 and the hero sample reading, `--font-weight-bold` for headings, labels, and numbers, `--font-weight-base` for body text, and `--font-weight-light` for lead paragraphs (the shared `.lead` class) under a heavy heading, the greeting, and the thin lead-in of the hero heading.

- `--font-size-sm`: the smallest interface size, for card meta (timestamps, footer notes), hint and error text, stat details, and fixed spaces: badges, units, chart axes, day labels, and pattern numbers and tags.
- `--font-size-md`: the normal interface text, such as eyebrows, field labels, switches, legends, and descriptions.
- `--font-size-base`: body copy, labels, controls, and standard numbers.
- `--font-size-lg`: prominent supporting text and metric values.
- `--font-size-xl`: page headings.
- `--font-size-2xl`: hero headings and the primary glucose reading.

## Spacing

Use the shared scale for gap, padding, and margin. `--space-base` is the default for controls, cards, and forms; larger steps set page and section rhythm.

- `--space-xs`: segmented-control insets and tight icon gaps.
- `--space-sm`: compact controls and paired vertical padding.
- `--space-base`: most component padding.
- `--space-lg`: roomy components and card padding.
- `--space-xl`: page gutters and major surfaces.
- `--space-2xl`: primary page-level separation.

Interactive controls are at least `--tap-target` tall.

Spacing tokens are for gaps, padding, and margins only. Fixed dimensions of small round elements use the size tokens: `--size-dot` for status dots, `--size-marker` for step markers and the theme toggle thumb, and `--size-chip` for the avatar, icon chips, the carousel button, and the toggle track. A control can look chip-sized inside a larger invisible hit area. Circles and pills use `--border-radius-full`.

Dividers and control edges use `--border-hairline`. Keyboard focus uses the `focus-ring` mixin (`--focus-ring`, `--focus-ring-width`, `--focus-ring-offset`). Thin bars use `--size-bar`, and inputs, selects, and buttons share one height, `--size-control`, so they line up when placed side by side. Page content and the footer stop at `--container-max-width`. A short page, such as the signed-out home or a 404, adds `page-fit` to its `<main>`: on wide screens it fills the window between the header and footer, which share `--page-bar-height`, without scrolling. Content that should shrink with the window reads the space left over, which the class provides as a custom property. Narrow screens stack and scroll as usual.

## Components

### Buttons

- **Primary:** one per view, for the main action. Gradient fill with `--on-brand` text.
- **Secondary:** a raised surface for real alternatives.
- **Text:** quiet exits such as Cancel or Skip for Now, placed before the primary button. A form has at most two actions.

### Forms

- Every field has a visible label.
- How-to help that most people won't need goes in an info tooltip beside the label (the Input `tip`), not in the form.
- Error text replaces hint text in the same slot.

### Connection Wizard

- As few steps as possible. Only the glucose source is required.
- The last step finishes straight into the dashboard; no summary screen.

### Cards and Containers

- Use the shared `Card` component for raised, self-contained surfaces rather than recreating padding, radius, background, or shadow.
- Name card variants family-first with `card-*`, such as `card-chart`. Avoid nesting cards unless the inner surface is a genuinely separate concept.

### Account and Connections

- Sign-in and first connection live in onboarding or empty states.
- Account status, connection management, sign out, and disconnect live in the Account Menu, never in content, charts, or page footers.

### Data Visualization

- Derive the current reading's state from the shared glucose target configuration.
- Don't show a status label for an in-range reading.
- Dexcom Share supplies values and trend direction, not alert settings or state labels. Don't present derived labels as source-provided facts.

### Empty and Loading States

Keep navigation and locally known content visible. Use restrained, brand-tinted skeletons only over data-dependent regions, reserve the final layout, respect reduced motion, and never show sample content, zeros or empty content while a request is pending.

## UI Copy

- Title case for short labels, such as `Time in Range` and `Username or Email`. Sentence case for descriptive copy. This applies to design-system examples too.
- Action buttons read Verb Object (`Connect Dexcom`, `Save Changes`), never `Submit` or `OK`. Value selectors, tabs, and icon-only buttons are exempt.
- Keep menus action-oriented, and put privacy and data-handling details in onboarding or help.
- No trailing period on short sentences.
- Related status lines share one format; only the lead changes.
- Similar labels share one pattern: an icon followed by sentence-style text.
- Prefer one message for related failures over different wording per cause.

## Token Discipline

Use the smallest coherent set of foundational values. Components that express the same role reuse the same token, even when their geometry differs. A new token needs a distinct, reusable role that can be explained in one line, and it is added centrally in `_tokens.scss`.

## Do's and Don'ts

### Do

- **Do** make current glucose, trend, freshness, and target relationship unmistakable.
- **Do** pair glucose-state colors with text, icons, patterns, or labels.
- **Do** distinguish measured facts from estimates and generated interpretation.
- **Do** maintain WCAG 2.2 AA contrast for readable text, keyboard access, visible focus, and comfortable touch targets. `--muted` secondary text is the deliberate exception.

### Don't

- **Don't** create a cold clinical dashboard or a cluttered analytics suite.
- **Don't** use alarm-heavy visuals that create unnecessary anxiety.
- **Don't** rely on color alone to communicate glucose state.
- **Don't** use childish wellness styling or old-fashioned healthcare teal.
- **Don't** imply medical certainty or present generated interpretation as measured fact.
