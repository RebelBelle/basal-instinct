---
name: ui-audit
description: The one design audit for Basal Instinct. Runs an Impeccable critique on the screens that changed and reports at most five P0/P1 findings. Use when the user asks for a UI audit, design review or critique, after finishing a new screen, or before a release. Replaces running Impeccable, Hallmark and Tasteskill audits side by side.
argument-hint: '[screen or path] (defaults to screens changed since the last commit on main)'
---

# UI Audit

One capped audit instead of three overlapping ones. Mechanical checks already run in `npm run check` (`tests/ui/`), so this audit is for judgment only.

## When to run

- After a new screen or a substantial redesign of one.
- Before a release.
- When the user asks.

Not after every change. Routine regressions are the automated checks' job.

## Steps

1. **Scope.** Use the screen or path the user names. Otherwise list UI files changed since `main` (`git diff --name-only main...HEAD` plus uncommitted changes, limited to `src/`) and map them to screens: home (signed out), dashboard (signed in), connect wizard, account menu, design-system page. Audit only those screens. If nothing UI-related changed, say so and stop.
2. **Mechanical baseline.** Run `npm run test:ui`. If it fails, report those failures first. They are defects, not audit findings, and don't count toward the cap.
3. **Judgment pass.** Follow the Impeccable skill's `critique` command ([reference](~/.claude/skills/impeccable/reference/critique.md)) on the scoped screens, using `PRODUCT.md`, `PLAN.md` and `DESIGN.md` for context. For the dashboard, open the dev server with the mocked data from `tests/ui/fixtures.js` (`mockSignedIn`) via Playwright, or ask the user to connect. Don't assume a screen you didn't see.
4. **Filter before reporting.** Drop a finding when:
   - the automated checks cover it (overflow, axe WCAG 2.2 AA including contrast and target size, focus visibility, image weight);
   - it's already listed in the `PLAN.md` Later list, or in the memory backlog as deferred;
   - it's taste-only with no user impact (eyebrows, "concrete h1", marketing-page composition rules). This is an app for checking glucose, often at night, not a landing page;
   - it repeats a choice the user already made (see the memory on UI copy and color preferences, and the kept gradient).
5. **Cap.** Report at most **five** findings, P0 and P1 only, ranked by impact on reading glucose correctly and quickly. Each one gets one line: what it is, where (`file:line` or screen), and why it matters. Give the Impeccable score next to the previous one if a report exists in `.impeccable/critique/`.
6. **Keep the rest out of the reply.** Write the full critique to `.impeccable/critique/` (git-ignored) as Impeccable does. Mention the path in one line with how many P2/P3 items it holds. Don't list them.
7. **Stop.** Don't fix anything until the user picks findings. "Defer" means one line in the `PLAN.md` Later list.

## Never

- Run Hallmark, Tasteskill, or a second audit skill alongside this one.
- Report more than five findings, even if asked to be thorough. Offer the full file instead.
- Turn a finding the automated checks could catch into an audit item. Add a check to `tests/ui/ui.spec.js` instead, and list that as the finding.
