# Reusable Engineering Rules

This is a lightweight, project-agnostic ruleset. Copy it into future projects and give it to development agents.

## Prefer configuration over hard-coding

Try not to hard-code values unless they are genuinely fixed, local, and unlikely to be reused.

- Put repeated domain values, thresholds, limits, units, and feature settings in a shared configuration module.
- Define colors, spacing, typography, and state styles as semantic design tokens such as `success`, `warning`, and `danger`.
- Read user-specific values such as names, preferences, locale, and time zone from profile or application state.
- Derive dates, times, greetings, labels, and summaries from current data and locale-aware formatters.
- Keep environment-specific URLs, credentials, and deployment settings in environment configuration. Never commit secrets.
- Keep personal or sensitive information out of source code, fixtures, logs, and version control.

## Name CSS classes by family first

Use a consistent, family-first naming order so related selectors are easy to read, search, and scan together. This follows the predictable vocabulary used by frameworks such as Bootstrap.

- Prefix visual families with the shared noun, followed by the role or variant: `icon-brand`, `icon-metric`, `icon-legend`, and `arrow-trend`.
- Prefer `icon-metric` over `metric-icon`, and `button-primary` over `primary-button`.
- Apply the same pattern to other established component families when it improves discovery, such as `button-*`, `card-*`, `switch-*`, and `skeleton-*`.
- Do not add generic classes to elements that need no styling or semantic hook. The convention governs names that are actually required.
- Avoid broad element selectors such as `.component svg` when a family class makes the styling intent clearer.

Stylelint enforces this convention automatically through `npm run lint:css`, which is included in `npm run check`. Run `npm run audit:css` before a release, after a major redesign, or after roughly 10–15 UI-focused changes for a stricter standalone stylesheet report. Developers should not need to remember to request routine naming checks manually.

## When hard-coding is reasonable

Hard-coded values are acceptable for stable standards, one-off layout details, temporary prototypes, and clearly identified sample fixtures.

When a hard-coded value gains a second consumer or represents product policy:

1. Give it a descriptive name.
2. Move it to shared configuration or a semantic token.
3. Update every consumer to use the shared source.
4. Remove obsolete duplicates.

## Prevent design-token drift

Do not create several near-duplicate values to tune individual components independently. This is a design-system failure even when every value appears only once.

- Before introducing a visual value, check the existing tokens and use the closest established semantic role.
- Reuse one shared token when multiple components express the same role. Component-specific geometry or composition may vary without creating a new foundational value.
- Add a new token only when it represents a meaningfully different, reusable role. Document that distinction where the token is defined.
- During UI work, audit the affected value family as a whole, including color, spacing, typography, radius, elevation, borders, and motion. Consolidate arbitrary or near-identical variants instead of preserving accidental differences.

## Treat loading as a first-class interface state

Do not render empty states, sample content, zero values, or stale placeholders while asynchronous data is still being resolved.

- Keep stable application chrome and immediately available local content visible.
- Apply loading treatment only to regions that depend on pending data. Avoid blocking full-page overlays unless the entire page is unavailable.
- Prefer skeletons that reserve the final content's approximate shape and dimensions so loading does not cause layout shift.
- Use one coherent loading vocabulary across the product instead of inventing a new spinner or animation for each feature.
- Expose loading semantics with `aria-busy` and concise assistive text. Loading animation must respect reduced-motion preferences.
- Replace loading with an explicit success, empty, or error state when the request settles. Never let failed data silently fall back to realistic sample content.

## Prefer less interface copy

Less is more. Product interfaces should say only what the user needs to understand the current state or complete the next action.

- Do not add explanatory, reassuring, or promotional copy to familiar controls unless it resolves a real ambiguity or risk.
- Keep menus and compact surfaces action-oriented. Avoid footnotes, helper paragraphs, and repeated context inside them.
- Use the shared muted text token as the default for dropdown and menu text. Introduce a stronger semantic color only when the item communicates a distinct state that requires it.
- Put security, privacy, and data-handling details in onboarding, consent flows, contextual help, or a dedicated policy surface. Do not repeat them in routine account menus.
- Remove text that merely describes what the interface already communicates through its label, state, or placement.

## Write action buttons as Verb Object

Use concise, title-cased action labels in the form “Verb Object” or “Verb Noun,” such as `Connect Dexcom`, `Save Changes`, or `Remove Data`.

- Start with a specific action verb and name the object being acted on.
- Keep the same label when a button reveals and submits successive stages of one task unless the action materially changes.
- Avoid vague labels such as `Submit`, `Continue`, `OK`, or `Click Here`.
- Keep capitalization in title case for visible action-button labels.
- Compact value selectors, navigation tabs, and icon-only buttons are exempt because their labels describe a destination, value, or accessible name rather than an action.

## Always declare button types

Every HTML `<button>` must include an explicit `type` attribute. Never rely on the browser default, because an untyped button can become a submit button when it is placed inside or associated with a form.

- Use `type="button"` for controls, toggles, menu actions, dialogs, file pickers, and any button that does not submit a form.
- Use `type="submit"` only for the button that intentionally submits its associated form.
- Use `type="reset"` only when native form reset behavior is explicitly required.
- Treat a missing button type as a bug even when the button currently sits outside a form; markup can be reorganized later and silently change its behavior.

## Put account and connection controls where users expect them

- Place sign in and initial connection actions in onboarding, an empty state, or a dedicated account/settings surface.
- Place account status, connected-service management, sign out, and disconnect actions in the upper-right account or avatar menu on desktop.
- Keep the same actions in an equally predictable account menu or settings destination on mobile.
- Do not place disconnect, sign out, or account-management controls inside primary content, reports, charts, or at the bottom of long pages.
- Destructive account actions must be clearly labeled and visually distinct, but they should not dominate the menu.

## Start with an automated quality baseline

Every application should install and configure a linter when the project is created. Linting is part of the standard development setup, not an optional cleanup step.

For JavaScript React applications built with Vite, use this baseline development package set:

- `eslint`
- `@eslint/js`
- `globals`
- `eslint-plugin-react-hooks`
- `eslint-plugin-react-refresh`

Use ESLint's flat configuration format in `eslint.config.js`. Apply browser globals to client source, Node globals to build and server files, enable the recommended JavaScript and React Hooks rules, and ignore generated output such as `dist`.

Every application should expose these package scripts:

- `lint`: run ESLint across the repository.
- `check`: run linting followed by the production build or the project's broader verification suite.

Run `npm run check` before considering a change complete. Adapt framework-specific plugins when the stack is not React and Vite, while keeping ESLint and an equivalent automated check as the baseline.

## Agent check

Before completing a change, search for duplicated literals introduced or affected by the work. Ask:

- Is this value user-specific?
- Could product requirements change it?
- Does another component calculate or display the same concept?
- Would a future agent know where to update it safely?

If any answer is yes, use a named shared value instead of repeating the literal.
