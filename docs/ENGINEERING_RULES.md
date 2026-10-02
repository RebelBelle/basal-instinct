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

Treat the design system as a constrained, shared vocabulary rather than a collection of component-level preferences. Colors, typography, spacing, radii, shadows, borders, and motion values must come from the project's token file or other designated design-system source.

- Before writing a visual value, inspect the existing tokens and use the established token for that role. Do not approximate it with a nearby literal.
- Do not introduce raw colors, ad hoc font sizes or weights, arbitrary margins or padding, one-off radii, shadows, borders, or animation timings in component styles when a token can express the decision.
- Use the shared spacing scale for both `margin` and `padding`. A token's name does not limit the CSS properties it may serve; prefer a neutral spacing scale when maintaining or expanding the system.
- Keep the palette and typography scale intentionally small. A new component is not, by itself, a reason to add a new color, font weight, text size, or spacing value.
- Prefer semantic aliases such as `primary`, `surface`, `muted`, `success`, or `danger` over palette values when the usage communicates a role. This allows the visual language to evolve without rewriting consumers.
- Reuse one shared token when multiple components express the same role. Component-specific composition may vary without creating a new foundational value.
- Add a token only when no existing token accurately expresses a meaningfully distinct and reusable design decision. Document the distinction at the source and update all equivalent consumers together.
- Do not add a token merely to disguise a one-off literal. If a value has only one consumer, first determine whether the component should conform to the existing system.
- Avoid local custom-property aliases that simply rename a global token without adding semantic meaning. They increase vocabulary without improving consistency.
- During UI work, review the affected value family as a whole. Consolidate accidental or near-identical variants instead of preserving them for visual fidelity to inconsistent legacy code.
- When implementing from a mockup or reference, translate it into the existing design system. Do not reproduce every sampled value as a new token.

If the system genuinely lacks a needed value, extend it deliberately before using the value in components. Changes that expand a foundational scale or palette should be easy to identify in review and justified by reuse, accessibility, or a distinct semantic role.

## Keep authored styles readable and generated styles disposable

SCSS is source code and must remain optimized for people to read and maintain. Generated CSS is build output and should be optimized for delivery.

- Format SCSS with Prettier. Put declarations on separate lines, alphabetize component declarations with Stylelint, and run both checks in CI.
- Nest closely related descendants, states, pseudo-classes, and pseudo-elements beneath their component selector when that makes the relationship clearer. Do not create deep nesting or hide unrelated selectors inside a component.
- Use Stylelint for correctness, design-system constraints, naming conventions, and bounded nesting. Do not weaken its standard baseline merely to preserve inconsistent legacy formatting.
- Import SCSS source through the application build system and let the production build compile and minify it.
- Do not manually edit, commit, or reference generated CSS or source maps from the source directory. Keep production output in the ignored build directory.
- Provide format, format-check, lint, lint-fix, and production-build commands in the project's base setup so these expectations are executable rather than documentation-only.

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

## Use title case for UI labels

Use title case for short, authored English UI labels across the application and its design-system examples. Write `Text Input`, `Reload Button`, `Example State`, and `Glucose Summary`, not `Text input`, `Reload button`, `Example state`, or `Glucose summary`.

- Apply this to field labels, buttons, menu items, navigation links, tabs, option names, table headers, chart legends, component and variant names, and short section titles.
- Capitalize the first and last words and all major words, including verbs. Keep interior articles (`a`, `an`, `the`), coordinating conjunctions (`and`, `but`, `or`, `nor`, `for`, `so`, `yet`), and short prepositions (`at`, `by`, `for`, `in`, `of`, `on`, `to`, `up`, `via`) lowercase. Examples: `Time in Range`, `Username or Email`, `Glucose at a Glance`.
- Use the same casing for short accessible control and region names. Reuse the visible label when possible; do not derive a human-facing label from a lowercase code identifier.
- Keep sentences and descriptive copy in sentence case: helper text, instructions and placeholders, error and loading messages, status updates, image descriptions, and conversational or marketing headlines. An HTML heading or `aria-label` attribute does not by itself make text a short label.
- Preserve official brand and product spelling, acronyms, technical identifiers, units, user-entered text, and externally supplied data. Do not apply English title-case rules to other locales; follow the target language's conventions.
- Author the correct casing in the source string or translation. Do not use CSS `text-transform: capitalize` or a blanket runtime conversion, which can distort names, units, and localized text.
- During UI review, check both visible and accessible labels, including examples and shared label configuration. This is an editorial rule; passing automated checks alone does not verify capitalization.

This convention is independent of the framework or product and should be carried into future projects with this ruleset.

## Omit trailing periods from UI error messages

Treat UI error messages as concise messages: use sentence case without a trailing period. Write `Enter a valid password`, not `Enter a valid password.` This applies to field validation, inline errors, error banners, and error-state examples across projects. Preserve internal punctuation when a message has multiple clauses or sentences. Author this in the source copy or translation; do not blindly strip punctuation from external messages or other locales.

## Write action buttons as Verb Object

Use concise, title-cased action labels in the form “Verb Object” or “Verb Noun,” such as `Connect Dexcom`, `Save Changes`, or `Remove Data`.

- Start with a specific action verb and name the object being acted on.
- Keep the same label when a button reveals and submits successive stages of one task unless the action materially changes.
- Avoid vague labels such as `Submit`, `Continue`, `OK`, or `Click Here`.
- Keep capitalization in title case for visible action-button labels.
- Compact value selectors, navigation tabs, and icon-only buttons are exempt from the Verb Object structure because their labels describe a destination, value, or accessible name rather than an action. The UI-label capitalization rule still applies.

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
