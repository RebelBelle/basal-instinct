# Basal Instinct Plan

The product and its boundaries are in [PRODUCT.md](PRODUCT.md).

Connections come first: every live source should be easy to set up and reliable before adding imports or insights that depend on them.

## 1. Connection setup wizard

Built (`ConnectWizard`): Dexcom, optional pump, and summary steps. The Account Menu lists each connection's status (updated, stale, failing, not connected) with its own disconnect or add button, flags problems with a dot on the avatar, and ends with Sign Out, which forgets every connection. Disconnecting and signing out ask for confirmation because reconnecting needs credentials.

Replace separate connect screens with one short, warm "Connect your data" wizard, so the user never has to find a second or third connect flow on their own.

- **Step 1, glucose (required):** Dexcom Share sign-in, as today.
- **Step 2, pump (optional, skippable):** "Use an insulin pump?" leads to Nightscout site URL and read-only token, with a plain-language explanation of what Nightscout is, where to find the token, and a live connection check. Skipping leaves a gentle way back in.
- **Done:** a short confirmation of what is connected and what the chart will show.
- The same flow reopens from the Account Menu to add, fix, or remove a connection later, and shows each connection's status (connected, stale, failing).
- Fun comes from illustration, motion, and warm copy within the existing design system, not from extra steps. Keep it to as few screens as possible; every step must be skippable except the glucose source.
- Future sources (Apple Health, Clarity CSV) slot in as additional optional steps rather than new flows.

## 2. Exact Temp Rate percentage

Done locally: a patched `process_basal.py` is mounted into the tconnectsync container and uploads `tempRate` and `profileBasalRate`; `src/lib/tempBasal.js` prefers them over the estimate. The patch is kept locally; re-check it after tconnectsync image updates.

## 3. Multi-day summaries

Built: the summary card switches between Today and the last 7, 14, 30, and 90 days (`MetricSummary`, `HistorySummary`), using Nightscout glucose history. Each period shows time in range with the below/above split, average, GMI, and sensor wear, and notes when sensor wear is under 70%, the common guideline for trustworthy CGM summaries. Days of history and sensor wear double as the honest data-volume measure.

Every period is always in the switch, so the card shows what it can do. A period without honest numbers shows a friendly empty state instead: connect Nightscout (with an Add Pump action), Nightscout unreachable, no readings yet, or history that doesn't cover the whole period yet (with the days to go). A period shows numbers only once history covers all of it, so "Last 90 Days" never shows a shorter window under its name. Empty states use named illustration slots (`EmptyStateIllustration`) with placeholders until finished artwork arrives. The card body shows a skeleton while history loads.

## 4. Tooltips on icon-only buttons

Built: `Tooltip` wraps an existing button when given no `label` and repeats its aria-label in a bubble hidden from screen readers. The theme toggle, avatar, show/hide password, carousel play/pause, and Account Menu row actions use it, and the UI checks fail on an icon-only button without one.

Every clickable button that shows only an icon gets a tooltip naming what it does, so nobody has to guess.

- **Buttons today:** theme toggle (`ThemeToggle`), avatar menu trigger (`Dropdown`), show/hide password (`Input`), carousel play/pause (`HeroVisual`).
- **Reuse `Tooltip`:** today it renders its own trigger button. Let it wrap an existing button instead, so the button keeps its own click action and the tooltip only describes it.
- **Same words:** the tooltip text matches the button's `aria-label` and title-case label rules, and follows its state (for example Pause or Play).
- **Touch:** a tap runs the action, so the tooltip shows on hover and keyboard focus only.
- **Guard it:** a UI check in `tests/ui/ui.spec.js` fails when a button with no visible text has no tooltip.

## 5. Positive reinforcement in Steady Days card

Built: one cheering note per week, biggest win first: a streak longer than the week, a perfect week, a streak of 2+, a good week (`STEADY_DAYS.goodWeek`), a few steady days, one steady day, and a fresh-start line when no day was steady. The streak (`summarizeSteadyDays`) counts steady days in a row ending yesterday across the whole history. Each day marker opens a tooltip with that day's % in range, and a check mark grows on hover or focus. A cheer streams in word by word with its exclamation in bold and an emoji typed after it, and streams again when the mouse enters the card; reduced motion shows it at once.

Make the Steady Days card a cheerleader: warmer, celebratory copy for steady days and streaks ("Great job!"). The copy rewards unbroken momentum, scaling up the excitement as the streak grows, and avoids any shame around blood sugar fluctuations. Include a tooltip on each day's check mark with that day's % in range.

## 6. Part-of-day strip optimizations

Built: each part shows the Time in Range split bar (`RangeSplitBar`) with below, in range and above shares from `summarizeDayParts`, and its start hour (`formatHour`) in a muted line under its name.

Make the part-of-day strip self-explanatory: give each part a mini version of the Time in Range split bar (below, in range, above), so an 82% Afternoon shows its 18% out of range instead of looking unfinished. Also show each part's hours (Evening is 5 PM to midnight, from `GLUCOSE_DAY_PARTS`). Needs below and above shares per part from `summarizeDayParts`.

## 7. Refresh Nightscout history incrementally

Built: the first load fetches 90 days of readings and boluses; each 5-minute refresh fetches only the last 6 hours (`NIGHTSCOUT_HISTORY.overlapHours`) and merges it in (`mergeRecentRecords`), since pump data can arrive late with older timestamps. A full reload every hour (`fullReloadIntervalMs`) catches deletions and older backfills.

In preparation for if/when Basal Instinct ever runs against a remote Nightscout, fetch only readings newer than the last one. Today it reloads 90 days (about 680 KB) every 5 minutes from the local site.

## 8. Medical Disclaimer page

Built: `/medical-disclaimer` (`MedicalDisclaimer`) with a last-updated date, and a shared `Footer` reading "Not a medical device · Medical Disclaimer". The UI checks cover the page.

Show a Medical Disclaimer text link in the footer, and build a Medical Disclaimer page to point to.

## 9. AI insights

Built, first slice without an LLM: the Patterns card (`PatternsCard`, `summarizePatterns`) shows up to three lines under Today, lows first: possible forgotten boluses (a quick rise with no manual bolus logged, `detectUnloggedRises`) and how glucose looked 3 hours after today's boluses (`bolusOutcomes`). A line for the last 14 days reads daytime stretches between meals (4+ hours after a manual bolus, no unlogged rise) as a basal check, shown only for lows or drifting up or Control-IQ corrections, and points to the care team (`detectBasalPattern`). Another line names the daytime part that most missed its goal for time below or above range over the last 14 days, with a bar against the goal (`detectTimeOfDayPatterns`, nights left out). `detectOvernightPattern` does the same basal check for nights and is kept for a later setup step where the user picks the patterns they want to see. A gradient sparkle chip and a "Spotted for You" badge mark the card as generated, each line keeps its receipts behind Why We Think This, nothing after the last pump sync is judged, and the facts are typed objects a later LLM step can phrase. Thresholds live in `src/config/patterns.js`; `npm run test:unit` covers the detectors.

Help the user reflect on their own glucose with carefully framed, plain-language observations. Insights must follow the design principles in [DESIGN.md](DESIGN.md), especially honest uncertainty.

Proposed approach:

1. **Facts first, words second.** Deterministic code computes observations from the data, such as time in range by day part, overnight trend, rise after a bolus, glucose during and after a Temp Basal, or time in range by infusion site day (from Nightscout Site Change events, perhaps as a Site Day strip in the 14 Days period). An LLM may only phrase, rank, and connect those facts; it never reads raw data to invent its own. Every pattern lives in the Patterns card; the summary card (Today and the history periods) shows numbers only, so a pattern never appears twice or changes with the period switch. A later bolus check could read IOB at the peak: near zero and still high suggests the dose, significant IOB suggests timing.
2. **Show the receipts.** Each insight names its time window and the facts behind it, and is visibly labelled as generated.
3. **Gently actionable, never prescriptive.** An insight may suggest one next step the user controls, phrased as an option and paired with the facts behind it: "You might try bolusing a little earlier before breakfast" or "Site day 3 often runs higher; an earlier site change may help." Insights never give insulin amounts, rates, ratios, or setting values, and never suggest changing pump settings alone: recurring patterns and setting questions point to the care team.
4. **Protect health data.** Sending data to an LLM provider is opt-in. API keys stay server-side, payloads contain aggregated facts instead of raw readings where possible, and nothing is persisted beyond the local session.

A good first slice is a single daily summary card ("Today at a glance") built from facts the app already computes, before adding chat or multi-day analysis.

Open questions:

- On-demand questions as well as the daily card?
- Which model and provider for the LLM step, and is local inference worth considering for privacy?

## 10. Pump settings and what changed

Show the user's pump settings in one place, then show how glucose looked before and after each settings change. Insights follow section 9: a setting change shown here may prompt a question for the care team, never a suggested value.

1. **Settings panel.** Show the active Nightscout profile in one cohesive spot: basal schedule, carb ratios, correction factors, target, and DIA. Useful on its own.
2. **Change history.** List profile versions by `created_at` and mark which settings changed in each.
3. **Before and after.** Pick a change and compare time in range and day parts (`detectTimeOfDayPatterns`) for the two weeks before and after. Show the windows and data volume, and an empty state when either side is too short.

Open questions:

- Does tconnectsync upload a new profile record for every pump settings change, or only some?
- How should overlapping changes (two changes within two weeks) be shown?

## 11. Meals and bolus timing

Show meals on the chart, then help the user see how bolus timing relates to the rise after a meal. Same rules as section 9: timing suggestions stay gentle, never dose amounts.

1. **Meal events.** Show carb entries as markers on the glucose chart, with carbs and bolus amount in the tooltip. Useful on its own.
2. **Post-meal response.** Detect the peak and time to peak after each meal (the deferred post-meal spike detection). Extends the existing bolus rise check in `detectPatterns`.
3. **Timing view.** Group meals by how early the bolus was given and compare typical peaks, for example "Meals bolused 15+ minutes early peaked about 2.5 mmol/L lower."

Verify first: tconnectsync may only upload carbs as a field on bolus records, not as separate meal entries. If so, a meal is a bolus with carbs, and there is no separate meal time to measure a pre-bolus gap. Check raw treatment records before scoping step 3.

## 12. See How It Works section or page

For visitors not ready to connect, show a See How It Works text link next to the homepage's Connect Dexcom button, and build a How It Works section or page to point to.

## Later

- Validate the live Dexcom Share connection over a longer period.
- Expand visual analysis: multi-day overlays, typical-day (AGP-style) view, pattern detection in this app since Nightscout has none.
- Enable Clarity CSV import once live connections are solid.
- Agents that support product development as well as personal reflection.
- Larger touch targets for the range switches (chart hours and summary periods), on touch devices only: they are 32px tall, and 44px would be too big on desktop.
- Show an extended bolus while it's still delivering: tconnectsync uploads the extended part only when it finishes. The pump's `LidBolexActivated` event could feed a planned bar in the patched `process_bolus.py`, but tconnectsync's add-only sync would need an update step.
- Let users set their own target range and time-in-range goal, defaulting to 3.9–10 mmol/L and 70%. Dexcom Share sends neither, Nightscout's thresholds default to a narrower 4.4 bottom, and the Tandem Target BG is a dosing target, not a range. Today both are fixed in `src/config/glucose.js`.
