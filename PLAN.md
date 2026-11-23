# Basal Instinct Plan

The product and its boundaries are in [PRODUCT.md](PRODUCT.md).

Connections come first: every live source should be easy to set up and reliable before adding imports or insights that depend on them.

## 1. Connection setup wizard

**Problem:** each data source had its own connect flow for the user to find, and nothing showed whether a connection was still working.

**Built:** one wizard (`ConnectWizard`) for glucose (required) and pump (optional), reopened from the Account Menu, which shows each connection's status, flags problems, and confirms disconnect and sign out because reconnecting needs credentials. Future sources, such as Apple Health or Clarity CSV, join the same flow as optional steps.

## 2. Exact Temp Rate percentage

**Problem:** Nightscout's Temp Basal entries don't include the Temp Rate % the user set, so the app could only estimate it.

**Built locally:** a patched `process_basal.py` in the tconnectsync container uploads `tempRate` and `profileBasalRate`; `src/lib/tempBasal.js` prefers them over the estimate. Re-check the patch after tconnectsync image updates.

## 3. Multi-day summaries

**Problem:** today's numbers alone can't show whether a day was typical.

**Built:** the summary card covers Today and the last 7, 14, 30 and 90 days from Nightscout history (`MetricSummary`, `HistorySummary`): time in range with below and above, average, GMI and sensor wear. A period shows numbers only once history covers all of it, flags sensor wear under 70% (the usual guideline for trustworthy CGM summaries), and otherwise explains why there are no numbers yet.

## 4. Tooltips on icon-only buttons

**Problem:** buttons that show only an icon make people guess what they do.

**Built:** every icon-only button names its action on hover and keyboard focus (`Tooltip`), matching its accessible name. A UI check fails on any icon-only button without one.

## 5. Positive reinforcement in Steady Days

**Problem:** glucose apps tend to dwell on what went wrong. Steady days and streaks deserve celebration, without shame around fluctuations.

**Built:** one cheering note per week, biggest win first, and a streak of steady days in a row ending yesterday (`summarizeSteadyDays`). Each day's % in range is one hover or focus away. Motion respects reduced motion.

## 6. Part-of-day strip

**Problem:** a part of the day at 82% in range looked unfinished, with no hint of where the other 18% went or which hours the part covers.

**Built:** each part shows its below, in range and above shares (`summarizeDayParts`) and its hours.

## 7. Refresh Nightscout history incrementally

**Problem:** reloading 90 days of history (about 680 KB) every 5 minutes is wasteful and wouldn't scale to a remote Nightscout.

**Built:** the first load fetches 90 days of readings and boluses; each 5-minute refresh fetches only the last 6 hours (`NIGHTSCOUT_HISTORY.overlapHours`) and merges it in (`mergeRecentRecords`), since pump data can arrive late with older timestamps. A full reload every hour (`fullReloadIntervalMs`) catches deletions and older backfills.

## 8. Medical Disclaimer page

**Problem:** the app must say plainly that it isn't a medical device and mustn't guide treatment, somewhere people can find it.

**Built:** `/medical-disclaimer` (`MedicalDisclaimer`), linked from a shared footer (`Footer`), with a last-updated date.

## 9. AI insights

**Problem:** the data shows what happened, not what keeps happening or what's worth a question. The user wants plain-language observations about their own patterns, framed honestly, without being told what to do.

**Built, first slice without an LLM** (`PatternsCard`, `summarizePatterns`; thresholds in `src/config/patterns.js`, tests in `npm run test:unit`):

- **Possible forgotten meal bolus:** a quick rise with no manual bolus logged (`detectUnloggedRises`).
- **After boluses:** whether today's manual boluses left glucose in range, high or low after 3 hours (`bolusOutcomes`).
- **Basal between meals:** lows, or drifting up and Control-IQ corrections, in daytime stretches 4+ hours after a manual bolus over 14 days (`detectBasalPattern`).
- **Part of day:** the daytime part that most missed its consensus goal for time below or above range over 14 days (`detectTimeOfDayPatterns`).

Every pattern lives in the Patterns card; the summary card shows numbers only, so nothing appears twice or changes with the period switch. Nights are left out because the user's are steady; `detectOvernightPattern` is kept for when the user can choose which patterns to see.

**Data and limits:** pump data reaches Nightscout about an hour late; carbs arrive only as a field on bolus records; Control-IQ adjusts basal on its own, so basal questions show up as drift and corrections, not as rates.

**Rules:**

1. **Facts first, words second.** Deterministic code computes the facts. A later LLM may only phrase, rank and connect them; it never reads raw data to invent its own.
2. **Show the receipts.** Each insight can show its time window and the numbers behind it, and is visibly marked as generated.
3. **Gently actionable, never prescriptive.** At most one next step the user controls, phrased as an option. Never insulin amounts, rates, ratios or setting values; recurring patterns and setting questions point to the care team.
4. **Honest uncertainty.** Nothing after the last pump sync is judged, and too little data means no insight.
5. **Protect health data.** Sending data to an LLM is opt-in, keys stay server-side, payloads carry aggregated facts instead of raw readings, and nothing is kept beyond the local session.

**Done when:** the user can tell at a glance what's worth a look today and lately, trusts why each item was raised, and knows when something belongs with the care team.

**Open questions:**

- Should the user choose which patterns they see (nights, for example), and when: during setup or later?
- On-demand questions as well as the card?
- Which LLM provider, or is local inference worth it for privacy?
- Which facts next: Temp Basal outcomes, infusion site day, or insulin on board at a high (near zero suggests the dose, a lot suggests timing)?

## 10. Pump settings and what changed

**Problem:** pump settings (basal schedule, carb ratios, correction factors, target, DIA) are hard to see in one place, and there's no way to tell whether a settings change helped.

**Data and limits:** Nightscout profiles carry `created_at`. It's unknown whether tconnectsync uploads a new profile for every pump change. Two changes close together blur any before and after.

**Rules:** as in section 9. A change may prompt a question for the care team, never a suggested value.

**Done when:** the user can see their current settings, see what changed and when, and compare glucose before and after a change, with enough data shown to judge whether the comparison is fair.

**Open questions:**

- Does tconnectsync upload a profile for every settings change, or only some?
- How should overlapping changes be handled?

## 11. Meals and bolus timing

**Problem:** the user can't see when meals happened alongside glucose, or whether bolusing earlier tends to soften the rise after eating.

**Data and limits:** carbs may exist only as a field on bolus records, so a meal's time would equal its bolus time and a pre-bolus gap couldn't be measured. Check raw treatment records before scoping the timing question.

**Rules:** as in section 9. Timing ideas stay gentle; never dose amounts.

**Done when:** meals are visible alongside glucose, the rise after each meal (peak and time to peak) is known, and, if the data allows, the user can compare rises by how early the bolus came.

## 12. How it works for visitors

**Problem:** visitors who aren't ready to connect can't see what the app does before handing over credentials.

**Done when:** from the homepage, a visitor can learn what Basal Instinct shows and how it handles their data, without connecting.

**Open question:** a homepage section or its own page?

## Later

- Validate the live Dexcom Share connection over a longer period.
- Expand visual analysis: multi-day overlays, typical-day (AGP-style) view, pattern detection in this app since Nightscout has none.
- Enable Clarity CSV import once live connections are solid.
- Agents that support product development as well as personal reflection.
- Larger touch targets for the range switches (chart hours and summary periods), on touch devices only: they are 32px tall, and 44px would be too big on desktop.
- Show an extended bolus while it's still delivering: tconnectsync uploads the extended part only when it finishes. The pump's `LidBolexActivated` event could feed a planned bar in the patched `process_bolus.py`, but tconnectsync's add-only sync would need an update step.
- Let users set their own target range and time-in-range goal, defaulting to 3.9–10 mmol/L and 70%. Dexcom Share sends neither, Nightscout's thresholds default to a narrower 4.4 bottom, and the Tandem Target BG is a dosing target, not a range. Today both are fixed in `src/config/glucose.js`.
- Let the user answer a possible forgotten bolus ("Did you eat then?"), once an insight or the detector uses the answer.
