# Basal Instinct

## Register

product

## Users

Basal Instinct is initially for its creator, a person with Type 1 diabetes who wants to understand their blood sugar throughout the day without navigating a dense clinical interface. It may later support other people with diabetes who want the same calm, legible overview.

The primary job is to check the current glucose state quickly, understand the recent direction and daily context, and eventually receive useful, carefully framed insights from connected health data and LLM agents.

## Product Purpose

Basal Instinct turns continuous glucose data into a clear one-page view. Success means the user can understand what is happening at a glance, explore patterns without feeling overwhelmed, and distinguish measured facts from generated interpretation.

Basal Instinct does not provide medical advice, replace CGM alerts, or serve as an alarm or dosing system. It does not provide meal, insulin, exercise, or general event entry; dedicated diabetes-management tools already serve that workflow, and this product stays focused on viewing glucose state and patterns. Local setup and Dexcom connection instructions live in [AGENTS.md](AGENTS.md#local-development).

## Data Sources

- **Dexcom Share (primary glucose feed).** Live readings through the unofficial Share service, because the official Dexcom API delays mobile-uploaded data outside the US. The creator's Canadian account uses the outside-US Share environment. Still experimental.
- **Nightscout (insulin pump data and glucose history).** A Tandem t:slim syncs basal, bolus, suspension, and Temp Rate events to a local Nightscout site through tconnectsync. The glucose chart layers these onto Dexcom readings: basal bars, Temp Basal overlay, bolus markers, extended-bolus delivery bars, and IOB. Correlation happens in this app (`mergeTreatments`, `tempBasal`). Users connect it in the connection wizard or from the Account Menu; running Nightscout and tconnectsync locally is covered in [docs/NIGHTSCOUT.md](docs/NIGHTSCOUT.md).
  - **History, not now.** When the CGM sensor is paired with the pump, tconnectsync also uploads its glucose readings, so Nightscout is the source for glucose older than 24 hours. Dexcom Share stays the source for the current reading and the last 24 hours. Share cannot look further back, and Nightscout readings arrive in pump batches that are usually about an hour old and can lag by several hours, so neither can do the other's job.
  - **Urgent low comes from Nightscout.** The current reading shows Urgent Low below the user's Nightscout urgent-low threshold (`BG_LOW`). Dexcom Share sends no thresholds, so without Nightscout every reading below range is Low; the app never picks its own urgent-low number.
  - **Nightscout is the store.** Basal Instinct keeps no copy of health data. It reads history from Nightscout on demand and holds it in memory only. How long history lasts is up to the user's Nightscout site.
- **Sample data.** Realistic readings for demos and the signed-out state.
- **Dexcom Clarity CSV import.** Implemented but hidden behind `DATA_SOURCE_FEATURES.clarityCsvImport`.
- **Apple Health (possible future source).** HealthKit is unavailable to a browser app, so support would need a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

The Temp Rate percentage is exact when the locally patched tconnectsync uploads the pump's `tempRate` and `profileBasalRate` (see [docs/NIGHTSCOUT.md](docs/NIGHTSCOUT.md)). Entries without those fields, such as data uploaded before the patch, fall back to an estimate from the delivered rate and the Nightscout profile active at the time, shown with a `~`.

## Plan

Connections come first: every live source should be easy to set up and reliable before adding imports or insights that depend on them.

### 1. Connection setup wizard

Built (`ConnectWizard`): Dexcom, optional pump, and summary steps. The Account Menu lists each connection's status (updated, stale, failing, not connected) with its own disconnect or add button, flags problems with a dot on the avatar, and ends with Sign Out, which forgets every connection. Disconnecting and signing out ask for confirmation because reconnecting needs credentials.

Replace separate connect screens with one short, warm "Connect your data" wizard, so the user never has to find a second or third connect flow on their own.

- **Step 1, glucose (required):** Dexcom Share sign-in, as today.
- **Step 2, pump (optional, skippable):** "Use an insulin pump?" leads to Nightscout site URL and read-only token, with a plain-language explanation of what Nightscout is, where to find the token, and a live connection check. Skipping leaves a gentle way back in.
- **Done:** a short confirmation of what is connected and what the chart will show.
- The same flow reopens from the Account Menu to add, fix, or remove a connection later, and shows each connection's status (connected, stale, failing).
- Fun comes from illustration, motion, and warm copy within the existing design system, not from extra steps. Keep it to as few screens as possible; every step must be skippable except the glucose source.
- Future sources (Apple Health, Clarity CSV) slot in as additional optional steps rather than new flows.

### 2. Exact Temp Rate percentage

Done locally: a patched `process_basal.py` is mounted into the tconnectsync container and uploads `tempRate` and `profileBasalRate`; `src/lib/tempBasal.js` prefers them over the estimate. The patch is kept locally; re-check it after tconnectsync image updates.

### 3. Multi-day summaries

Built: the summary card switches between Today and the last 7, 14, 30, and 90 days (`MetricSummary`, `HistorySummary`), using Nightscout glucose history. Each period shows time in range with the below/above split, average, GMI, and sensor wear, and notes when sensor wear is under 70%, the common guideline for trustworthy CGM summaries. Days of history and sensor wear double as the honest data-volume measure.

Every period is always in the switch, so the card shows what it can do. A period without honest numbers shows a friendly empty state instead: connect Nightscout (with an Add Pump action), Nightscout unreachable, no readings yet, or history that doesn't cover the whole period yet (with the days to go). A period shows numbers only once history covers all of it, so "Last 90 Days" never shows a shorter window under its name. Empty states use named illustration slots (`EmptyStateIllustration`) with placeholders until finished artwork arrives. The card body shows a skeleton while history loads.

### 4. AI insights

Help the user reflect on their own glucose with carefully framed, plain-language observations. Insights must follow the design principles below, especially honest uncertainty.

Proposed approach:

1. **Facts first, words second.** Deterministic code computes observations from the data, such as time in range by day part, overnight trend, rise after a bolus, glucose during and after a Temp Basal, or time in range by infusion site day (from Nightscout Site Change events, perhaps as a Site Day strip in the 14 Days period). An LLM may only phrase, rank, and connect those facts; it never reads raw data to invent its own. Early building blocks exist: the Day Strip insight (`describeDayParts`), and the history periods (`summarizeHistory`), which flag day parts that miss the consensus goals for time below or above range and manual boluses (not extended ones) that started in range but were often still above target 3 hours later (`detectPatterns`). A later bolus check could read IOB at the peak: near zero and still high suggests the dose, significant IOB suggests timing.
2. **Show the receipts.** Each insight names its time window and the facts behind it, and is visibly labelled as generated.
3. **Never advise on dosing.** Insights describe what happened. They never recommend insulin, basal, or setting changes, and they suggest discussing recurring patterns with a care team.
4. **Protect health data.** Sending data to an LLM provider is opt-in. API keys stay server-side, payloads contain aggregated facts instead of raw readings where possible, and nothing is persisted beyond the local session.

A good first slice is a single daily summary card ("Today at a glance") built from facts the app already computes, before adding chat or multi-day analysis.

Open questions:

- Which questions does the user actually want answered day to day?
- Daily summary, on-demand questions, or both?
- Which model and provider, and is local inference worth considering for privacy?
- How should insights handle gaps such as missing CGM readings or a stale pump sync?

### 5. Tooltips on icon-only buttons

Every clickable button that shows only an icon gets a tooltip naming what it does, so nobody has to guess.

- **Buttons today:** theme toggle (`ThemeToggle`), avatar menu trigger (`Dropdown`), show/hide password (`Input`), carousel play/pause (`HeroVisual`).
- **Reuse `Tooltip`:** today it renders its own trigger button. Let it wrap an existing button instead, so the button keeps its own click action and the tooltip only describes it.
- **Same words:** the tooltip text matches the button's `aria-label` and title-case label rules, and follows its state (for example Pause or Play).
- **Touch:** a tap runs the action, so the tooltip shows on hover and keyboard focus only.
- **Guard it:** a UI check in `tests/ui/ui.spec.js` fails when a button with no visible text has no tooltip.

### Other ideas

- Validate the live Dexcom Share connection over a longer period.
- Expand visual analysis: multi-day overlays, typical-day (AGP-style) view, pattern detection in this app since Nightscout has none.
- Enable Clarity CSV import once live connections are solid.
- Agents that support product development as well as personal reflection.
- A See How It Works text link next to the homepage's Connect Dexcom button, for visitors not ready to connect; it needs a How It Works section or page to point to.
- Larger touch targets for the range switches (chart hours and summary periods), on touch devices only: they are 32px tall, and 44px would be too big on desktop.
- Refresh Nightscout history incrementally (fetch only readings newer than the last one) if Basal Instinct ever runs against a remote Nightscout; today it reloads 90 days (about 680 KB) every 5 minutes from the local site.
- Show an extended bolus while it's still delivering: tconnectsync uploads the extended part only when it finishes. The pump's `LidBolexActivated` event could feed a planned bar in the patched `process_bolus.py`, but tconnectsync's add-only sync would need an update step.
- Let users set their own target range and time-in-range goal, defaulting to 3.9–10 mmol/L and 70%. Dexcom Share sends neither, Nightscout's thresholds default to a narrower 4.4 bottom, and the Tandem Target BG is a dosing target, not a range. Today both are fixed in `src/config/glucose.js`.

### References

- **Luka Mini:** a small, glanceable current-glucose experience on macOS.
- **Diabetes Cockpit:** retrospective glucose combined with carbs, insulin, activity, sleep, and other context through Apple Health or Nightscout rather than directly from Dexcom.

## Look, Feel and Voice

Brand, visual language, and voice are defined in [DESIGN.md](DESIGN.md). This file covers what the product does and for whom.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Maintain sufficient contrast, full keyboard access, visible focus states, reduced-motion support, and readable text sizing. Charts and glucose states must provide labels, icons, patterns, or text alternatives so meaning never depends on color alone. Touch targets should remain comfortably usable on mobile devices.
