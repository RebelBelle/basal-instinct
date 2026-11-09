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
- **Nightscout (insulin pump data).** A Tandem t:slim syncs basal, bolus, suspension, and Temp Rate events to a local Nightscout site through tconnectsync. The glucose chart layers these onto Dexcom readings: basal bars, Temp Basal overlay, bolus markers, and IOB. Nightscout is a pipe for pump data, not a second glucose source, and correlation happens in this app (`mergeTreatments`, `tempBasal`). Users connect it in the connection wizard or from the Account Menu; running Nightscout and tconnectsync locally is covered in [docs/NIGHTSCOUT.md](docs/NIGHTSCOUT.md).
- **Sample data.** Realistic readings for demos and the signed-out state.
- **Dexcom Clarity CSV import.** Implemented but hidden behind `DATA_SOURCE_FEATURES.clarityCsvImport`.
- **Apple Health (possible future source).** HealthKit is unavailable to a browser app, so support would need a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

Some pump values are estimates rather than measurements. tconnectsync does not upload the Temp Rate percentage, so it is inferred from the delivered rate and the Nightscout basal profile and shown with a `~`. Uploading the exact value is part of the Plan. The estimate uses whichever Nightscout profile was active at the time, since tconnectsync records a new profile doc on every pump profile switch or edit.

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

Patch tconnectsync to upload the pump's `tempRate` and `profileBasalRate` with each basal entry (it already reads them), run that build locally or contribute it upstream, then use the exact value in `src/lib/tempBasal.js` instead of the estimate.

### 3. AI insights

Help the user reflect on their own glucose with carefully framed, plain-language observations. Insights must follow the design principles below, especially honest uncertainty.

Proposed approach:

1. **Facts first, words second.** Deterministic code computes observations from the data, such as time in range by day part, overnight trend, rise after a bolus, or glucose during and after a Temp Basal. An LLM may only phrase, rank, and connect those facts; it never reads raw data to invent its own. Early building blocks exist: the Day Strip insight (`describeDayParts`) and the currently unused `detectTimeOfDayPatterns`.
2. **Show the receipts.** Each insight names its time window and the facts behind it, and is visibly labelled as generated.
3. **Never advise on dosing.** Insights describe what happened. They never recommend insulin, basal, or setting changes, and they suggest discussing recurring patterns with a care team.
4. **Protect health data.** Sending data to an LLM provider is opt-in. API keys stay server-side, payloads contain aggregated facts instead of raw readings where possible, and nothing is persisted beyond the local session.

A good first slice is a single daily summary card ("Today at a glance") built from facts the app already computes, before adding chat or multi-day analysis.

Open questions:

- Which questions does the user actually want answered day to day?
- Daily summary, on-demand questions, or both?
- Which model and provider, and is local inference worth considering for privacy?
- How should insights handle gaps such as missing CGM readings or a stale pump sync?

### Other ideas

- Validate the live Dexcom Share connection over a longer period.
- Expand visual analysis: multi-day overlays, typical-day (AGP-style) view, pattern detection in this app since Nightscout has none.
- Enable Clarity CSV import once live connections are solid.
- Agents that support product development as well as personal reflection.

### References

- **Luka Mini:** a small, glanceable current-glucose experience on macOS.
- **Diabetes Cockpit:** retrospective glucose combined with carbs, insulin, activity, sleep, and other context through Apple Health or Nightscout rather than directly from Dexcom.

## Brand Personality

Calm, reassuring, and feminine. The product should feel polished and confident, combining Airbnb's clarity, Lev's warmth, Lovable's contemporary craft, Monarch's approachable data presentation, and Wealthsimple's restraint.

## Anti-references

Avoid cold clinical dashboards, alarm-heavy visuals, childish wellness styling, cluttered analytics suites, and generic health-tech teal. Do not rely on color alone to communicate glucose state. Avoid language or visual treatments that create unnecessary anxiety or imply medical certainty.

## Design Principles

1. **Reduce anxiety.** Present urgent information clearly without making normal monitoring feel alarming.
2. **Make now unmistakable.** Current glucose, trend, freshness, and target relationship should be immediately understandable.
3. **Reveal complexity progressively.** Keep the default view quiet, with deeper context available when the user seeks it.
4. **Communicate uncertainty honestly.** Separate measurements, estimates, and agent-generated interpretations.
5. **Keep health data human.** Use warm, direct language and meaningful context instead of clinical density.
6. **Build with one visual language.** Compose screens from the shared color, type, spacing, shape, elevation, and motion system. Prefer consistency and recognizable patterns over one-off styling or unnecessary visual variety.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Maintain sufficient contrast, full keyboard access, visible focus states, reduced-motion support, and readable text sizing. Charts and glucose states must provide labels, icons, patterns, or text alternatives so meaning never depends on color alone. Touch targets should remain comfortably usable on mobile devices.
