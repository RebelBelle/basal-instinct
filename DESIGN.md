---
name: Basal Instinct
description: A calm, legible glucose dashboard for understanding the day at a glance.
---

<!-- TEMPORARY SCAFFOLD: Replace prompts and placeholders with confirmed design decisions. -->

# Design System: Basal Instinct

## Overview

**Creative North Star:** [Add a short metaphor or phrase that captures the visual direction.]

[Describe the intended mood, level of visual density, and overall design philosophy.]

**Key characteristics:**

- Calm, reassuring, and human.
- Clear enough to understand at a glance.
- Progressive rather than clinically dense.
- [Add or revise characteristics.]

## Colors

[Document the palette, semantic color roles, and rules for glucose states. Add confirmed color tokens to the YAML frontmatter when ready.]

### Primary

- [Primary accent and its intended uses.]

### Semantic states

- **In range:** [Color and non-color treatment.]
- **Above range:** [Color and non-color treatment.]
- **Below range:** [Color and non-color treatment.]
- **Information, warning, and error:** [Roles and distinctions.]

### Neutrals

- [Background, surface, text, muted text, and divider roles.]

## Spacing

Use the shared spacing scale for gap, padding, and margin instead of introducing one-off component values. The `1rem` base token is the default for controls, cards, forms, and compact surfaces; larger tokens establish page and section rhythm.

- **XS:** `--space-xs` (`0.25rem`) for segmented-control insets.
- **SM:** `--space-sm` (`0.5rem`) for compact controls and paired vertical padding.
- **Base:** `--space-base` (`1rem`) for most component padding.
- **L:** `--space-lg` (`1.5rem`) for roomy components and section padding.
- **XL:** `--space-xl` (`2rem`) for page gutters and major surfaces.
- **2XL:** `--space-2xl` (`3rem`) for primary page-level separation.
- **3XL:** `--space-3xl` (`4rem`) for the widest layout gaps, such as two-column hero and summary grids.

## Token discipline

Use the smallest coherent set of foundational values. Components that express the same semantic role must reuse the same token, even when their local geometry or composition differs. Do not introduce near-duplicate values for component-by-component tuning. A new token requires a distinct reusable role that can be explained and documented.

## UI Copy

Use title case for short labels and sentence case for descriptive copy, following [the reusable UI-label rule](docs/ENGINEERING_RULES.md#use-title-case-for-ui-labels). Apply it to design-system examples as well as product screens.

## Typography

Use the five-step fixed `rem` scale for all typography. Choose the closest semantic role instead of introducing one-off sizes; Stylelint rejects raw `font-size` values. `--font-size-sm` is the minimum supported size for interface text.

- **SM:** `--font-size-sm` (`0.75rem`) for metadata, units, legends, captions, labels, buttons, controls, and supporting text.
- **Base:** `--font-size-base` (`1rem`) for body copy and standard numeric text.
- **L:** `--font-size-lg` (`1.25rem`) for prominent supporting text and metric values.
- **XL:** `--font-size-xl` (`2.5rem`) for page headings and responsive display headings.
- **2XL:** `--font-size-2xl` (`4rem`) for hero headings and primary glucose readings.

## Elevation

[Describe whether depth comes from tonal layering, borders, shadows, or a combination.]

- **Base surfaces:** [Default treatment.]
- **Raised controls:** [Buttons, menus, and interactive states.]
- **Floating surfaces:** [Tooltips or overlays, if used.]

## Components

[Document the shared shape, spacing, color, and interaction rules for recurring components.]

### Buttons

- **Primary:** [Usage, shape, padding, and states.]
- **Secondary:** [Usage, shape, padding, and states.]
- **Icon button:** [Sizing, hit area, and states.]

### Navigation

- [Top bar, active states, sticky behavior, and responsive treatment.]

### Data visualization

- Derive the current reading state from the shared glucose target configuration. Pair low and high colors with visible “Low Glucose” or “High Glucose” text so exception states never rely on color alone. Do not show a redundant status label for an in-range reading.
- Use the same semantic state token for current-reading text, chart marks, and legend markers. Low uses `--danger`; high uses `--warning`; in-range uses `--success`.
- Dexcom Share supplies glucose values and trend direction, not the user's app alert configuration or a presentation-ready glucose-state label. Do not represent derived state labels as source-provided facts.

### Empty and loading states

- Keep stable navigation and locally known content visible. Use restrained, brand-tinted skeletons only over data-dependent regions, reserve the final layout dimensions, respect reduced motion, and never show sample or empty content while a request is pending.

### Cards and containers

- Use the shared `Card` component for raised, self-contained surfaces rather than recreating padding, radius, border, background, or shadow in feature styles.
- The base card uses `--space-base`, `--card-radius`, `--card-border`, `--surface`, and `--card-shadow`. Variants may adjust layout and padding with the shared spacing scale while retaining the base surface vocabulary.
- Name card variants family-first with `card-*`, such as `card-chart`. Avoid nesting cards unless the inner surface represents a genuinely separate interaction or concept.

## Do's and Don'ts

### Do

- **Do** make current glucose, trend, freshness, and target relationship unmistakable.
- **Do** pair glucose-state colors with text, icons, patterns, or labels.
- **Do** distinguish measured facts from estimates and generated interpretation.
- **Do** maintain WCAG 2.2 AA contrast, keyboard access, visible focus, and comfortable touch targets.

### Don't

- **Don't** create a cold clinical dashboard or a cluttered analytics suite.
- **Don't** use alarm-heavy visuals that create unnecessary anxiety.
- **Don't** rely on color alone to communicate glucose state.
- **Don't** use childish wellness styling or generic health-tech teal.
- **Don't** imply medical certainty or present generated interpretation as measured fact.
