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

**Built:** the summary card covers Today and the last 7, 14, 30 and 90 days from Nightscout history (`MetricSummary`, `HistorySummary`, `PumpSummary`), with two faces switched at the card's bottom edge. Glucose: time in range with below and above, average, GMI and sensor wear. Insulin & Carbs: insulin, boluses and Bolus Carbs. Bolus Carbs are the carbs entered on boluses (section 11), not everything eaten. Insulin shows basal and bolus as units and shares of the total, like Tandem Source, with the number of manual and automatic boluses (`src/lib/insulinTotals.js`), numbers only, with no pattern built on them. Glooko's split of bolus into meal, correction and direct entry waits for the meal and correction split in section 13. For both, Today shows the total so far, and each longer period shows the average per day. A period shows numbers only once history covers all of it, flags sensor wear under 70% (the usual guideline for trustworthy CGM summaries), and otherwise explains why there are no numbers yet.

**Decisions:**

- Averages per day, for insulin and carbs alike, count only 24-hour stretches with enough pump data: the pump's records cover at least 90% of it (`INSULIN_SUMMARY`) and it holds at least one bolus. A stretch without any bolus is missing pump data, not a day without insulin or carbs.
- Basal is the pump's own total since midnight, never rate x time. The patched tconnectsync uploads it about every 10 minutes (`pump.dailyTotalBasal`). Without the patch, the app shows no basal total.
- Screens say Automatic Bolus, not a brand name such as Control-IQ, so the app reads the same for any automated pump (Tandem, Medtronic, Omnipod). Manual Bolus is its pair.
- Insulin and Bolus Carbs share the summary card as its Insulin & Carbs face (layout B3 on the Claude Design canvas), so the card keeps one height at every period. The face toggle sits at the bottom edge, apart from the period switch, so the two don't read as one control. When the period switch moves up to control the whole page, revisit the faces (see Later).

## 4. Tooltips on icon-only buttons

**Problem:** buttons that show only an icon make people guess what they do.

**Built:** every icon-only button names its action on hover and keyboard focus (`Tooltip`), matching its accessible name. A UI check fails on any icon-only button without one.

## 5. Positive reinforcement in Steady Days

**Problem:** glucose apps tend to dwell on what went wrong. Steady days and streaks deserve celebration, without shame around fluctuations.

**Built:** one cheering note per week, biggest win first, and a streak of steady days in a row ending yesterday (`summarizeSteadyDays`). Each day's % in range is one hover or focus away. A goal-hit day gets a brief confetti burst on load; hovering any goal-hit marker replays it there. No hits means no confetti. Motion respects reduced motion.

**Open tension:** the card copy looks forward through phrases such as "this week" and "a perfect week," while the markers show the last 7 whole days, which are a backward-looking rolling window. Decide whether the card should change to the current calendar week or change the copy and other cues to describe the last 7 days consistently.

## 6. Part-of-day strip

**Problem:** a part of the day at 82% in range looked unfinished, with no hint of where the other 18% went or which hours the part covers.

**Built:** each part shows its below, in range and above shares (`summarizeDayParts`) and its hours. Historical periods average each complete day part with at least 70% sensor wear (`summarizeHistory`, `HistorySummary`), calculated by Basal Instinct from raw glucose readings; Dexcom, Nightscout and tconnectsync don't supply precomputed breakdown values.

## 7. Refresh Nightscout history incrementally

**Problem:** reloading 90 days of history (about 680 KB) every 5 minutes is wasteful and wouldn't scale to a remote Nightscout.

**Built:** the first load fetches 90 days of readings and boluses; each 5-minute refresh fetches only the last 6 hours (`NIGHTSCOUT_HISTORY.overlapHours`) and merges it in (`mergeRecentRecords`), since pump data can arrive late with older timestamps. A full reload every hour (`fullReloadIntervalMs`) catches deletions and older backfills.

## 8. Medical Disclaimer page

**Problem:** the app must say plainly that it isn't a medical device and mustn't guide treatment, somewhere people can find it.

**Built:** `/medical-disclaimer` (`MedicalDisclaimer`), linked from a shared footer (`Footer`), with a last-updated date.

## 9. Pattern insights

**Problem:** the data shows what happened, not what keeps happening or what's worth a question. The user wants plain-language observations about their own patterns, framed honestly, without being told what to do.

**Built** (`PatternsCard`, `summarizePatterns`; thresholds in `src/config/patterns.js`, tests in `npm run test:unit`):

- **Possible forgotten meal bolus:** a quick rise with no manual bolus logged (`detectUnloggedRises`).
- **After boluses:** whether today's manual boluses left glucose in range, high or low after 3 hours (`bolusOutcomes`).
- **Basal between meals:** lows, or drifting up and Control-IQ corrections, in daytime stretches 4+ hours after a manual bolus over 14 days (`detectBasalPattern`).
- **Part of day:** the daytime parts that missed a consensus goal for time below or above range over 14 days, in one line when several miss the same goal (`detectTimeOfDayPatterns`).
- **Cause of part-of-day highs:** when Part of day flags time above range, one line gives the share of those highs that began within 3 hours of a carb bolus, and the share that began after 2+ carb boluses once it reaches 20% (`detectHighCause`). Quiet stretches in the same parts, read as in `detectBasalPattern`, decide the question: carb ratio only when they stay level, basal too when they drift up, nothing when too few.
- **Extended bolus splits:** time in range and lows in the 4 hours after meals on the two most used splits (share given now and duration), over all 90 loaded days. Meals start in range with no other carbs in that time, 3+ per split, 10 points apart; boluses stopped early are left out (`detectExtendedSplitPattern`).

Every pattern lives in the Patterns card; the summary card shows numbers only, so nothing appears twice or changes with the period switch. Nights are left out for now; `detectOvernightPattern` is kept for when the user can choose which patterns to see.

**Data and limits:** pump data reaches Nightscout about an hour late; carbs arrive only as a field on bolus records; Control-IQ adjusts basal on its own, so basal questions show up as drift and corrections, not as rates.

**Rules:**

1. **Facts first, words second.** Deterministic code computes the facts, and fixed templates word them.
2. **Show the receipts.** Each insight can show its time window and the numbers behind it.
3. **Gently actionable, never prescriptive.** At most one next step the user controls, phrased as an option. Never insulin amounts, rates, ratios or setting values; recurring patterns and setting questions point to the care team.
4. **Honest uncertainty.** Nothing after the last pump sync is judged, and too little data means no insight.

**Done when:** the user can tell at a glance what's worth a look today and lately, trusts why each item was raised, and knows when something belongs with the care team.

**Decisions:**

- The user chooses which patterns they see later, with switches on the Settings page, not during setup.
- The next fact is insulin on board at a high: near zero suggests the dose, a lot suggests timing. Temp Basal outcomes and infusion site day come after it.
- Recurring patterns stay in the card for a set time after they stop, marked Resolved with their dates. One-day patterns, such as today's, are left out.
- The Patterns card uses fixed templates only, with no LLM. An LLM belongs only to typed questions on the Later list.
- Later: separate patterns for highs down (or up) and lows up after a settings change. The settings outcome stays one experiment result, better or worse, but a rise in lows shouldn't go unnoticed, even within goal.

## 10. Pump settings and what changed

**Problem:** pump settings (basal schedule, carb ratios, correction factors, target, DIA) are hard to see in one place, and there's no way to tell whether a settings change helped. Most users rarely change settings (often once a year, by their care team) and only need to look them up. Some treat a change as an experiment and want to know whether it helped, so they can keep it, revert it or adjust again.

**Data and limits:** Nightscout profiles carry `created_at`. Two changes close together blur any before and after. A change to one time of day (a 15:00 carb ratio) shows mostly in that part of the day.

**Rules:** as in section 9. A change may prompt a question for the care team, never a suggested value. The outcome may show the value before the change as a receipt, but never recommends reverting to it or any other value.

**Done when:** the user can see their current settings, see what changed and when, and compare glucose before and after a change, with enough data shown to judge whether the comparison is fair.

**Decisions:**

- tconnectsync uploads one profile doc per pump settings change, not per sync.
- Changes closer together than the minimum comparison window are grouped into one change and compared before the first and after the last, so they aren't judged one at a time. A side with too few days or too little sensor wear shows no numbers.
- Once tconnectsync has uploaded a profile, profiles from anywhere else (such as Nightscout's own `Default` placeholder) are ignored, so the first pump profile is the baseline, not a change.
- Current settings and the outcome of a change live apart. Current settings, with the date they last changed, are on a Settings page reached from the Account Menu, which later also holds display preferences. The outcome is a pattern in the Patterns card that appears only after a change, waits until the after side has enough data, and leaves after a set time.
- The outcome compares the parts of the day a change touches as well as whole days.

**Built:**

- Settings history, change grouping and before/after comparison (`settingsHistory`, `groupChanges`, `compareSettingsChanges` in `src/lib/pumpSettings.js`; windows in `src/config/pumpSettings.js`; tests in `tests/unit/pumpSettings.test.js`).
- Settings page at `/settings` (`src/Settings.jsx`), opened from the Account Menu: current pump schedule, active profile, insulin duration and the date of the last change, with the values that change touched marked. Targets are left out until it's known what tconnectsync uploads for them.
- Outcome of the latest change (or group of close changes) in the Patterns card (`summarizeSettingsOutcome`, `changedRanges`): it waits for 7 days after the change, then compares the parts of the day the change touched. Like the other patterns it names the days compared, the part of the day that moved and the number behind it; its receipt shows both windows, the other glucose number and what changed. Old and new values stay on the Settings page. It leaves 14 days after its after window fills (`PUMP_SETTINGS_OUTCOME`). More lows counts only when time below also misses the consensus goal, and both more lows and less in range add the care-team line.

## 11. Meals and bolus timing

**Problem:** the user can't see when meals happened alongside glucose, or whether bolusing earlier tends to soften the rise after eating.

**Data and limits:** carbs exist only as a field on `Combo Bolus` records from tconnectsync, with no separate meal entries, so a meal's time equals its bolus time and a pre-bolus gap can't be measured directly. The glucose chart already shows boluses but not carbs.

**Rules:** as in section 9. Timing ideas stay gentle; never dose amounts.

**Done when:** meals are visible alongside glucose and the rise after each meal (peak and time to peak) is known.

**Built:** meals and their rises on the glucose chart (`mealRises`, `mealAt` in `src/lib/meals.js`; window in `src/config/meals.js`; tests in `tests/unit/meals.test.js`). A meal is a manual bolus with carbs. Hovering or focusing inside a meal's window draws its rise from the reading at the meal to the highest reading within 3 hours, cut short by the next meal, with the time it took. A window still open shows the highest so far, a window the next meal cut short while glucose was still at its highest says so, a highest reading under 1 mmol/L above the meal's reading shows as no clear rise, and a sensor gap shows no rise. The tooltip shows carbs, and the chart's text summary lists each meal.

**Decision:** bolus timing is left out. It can't be measured, and CGM lag is about as long as a typical pre-bolus, so an estimate would be noise.

## 12. How it works for visitors

**Problem:** visitors who aren't ready to connect can't see what the app does before handing over credentials.

**Done when:** from the homepage, a visitor can learn what Basal Instinct shows and how it handles their data, without connecting.

**Built:** a How It Works section on the homepage (`HowItWorks`). It doesn't cover data handling yet.

**Decision:** a section on the homepage, not its own page.

**Copy inspiration:** the playful onboarding saved in the Basal Instinct Inspo folder (2026-12-13): short, warm lines, one idea per screen.

## 13. Carb ratio or correction factor

**Problem:** a pattern such as running high after meals can come from the carb ratio, the correction factor, carb counting or timing. The user wants to know which setting a pattern points to, so they know what to bring to their care team.

**Data and limits:** the pump splits each bolus into meal and correction insulin, and the patched tconnectsync now uploads that split (`foodBolus`, `correctionBolus`), backfilled for 90 days. The split is the pump's suggestion, so it doesn't match an Override bolus. Control-IQ adjusts basal at the same time, carb counts are estimates, and a meal bolus given while high mixes both settings.

**Rules:** as in section 9. A pattern may say which setting it points to, never what to change it to.

**Done when:** a pattern about meals or corrections says whether it points to the carb ratio, the correction factor or neither clearly, and its receipt shows the boluses it used.

**Decisions:**

- Meal-only boluses that started in range test the carb ratio; correction-only boluses that started high test the correction factor. Mixed, Override, extended and Control-IQ boluses stay out.
- Each time slot of a setting gets its own pattern line, counting only boluses on its current value: the carb ratio or correction factor the pump recorded with the bolus. Boluses sent from the phone record neither, so those use the settings synced at the time. It shows with at least 10 boluses, when half stayed high or a quarter went low; fewer is too noisy to call "often". **Cause of part-of-day highs** keeps only its basal question.

**Built:** a Patterns line per time slot of the carb ratio or correction factor (`detectBolusSettings`), judged 3 hours after each bolus over 30 days for meals and 90 for corrections, which are rarer. Its receipt shows the dates and the count behind it. Patterns that need the care team now name what to ask about, instead of a card footer line.

## 14. Clearer receipts

**Problem:** "Why we think this" receipts hold the right proof but are dense, and each pattern words them differently. Lines have no labels, ranges are written differently ("5 PM–12 AM" next to "May 3 – 17"), and some lines repeat the detail line above them.

**Data and limits:** every receipt is three lines (When, Glucose, Basis) built in `PatternsCard.jsx`. Date ranges come from `Intl` `formatRange`, which spaces the dash, and time ranges are joined by hand.

**Rules:** as in section 9: receipts keep the time window and the numbers behind a pattern. Less is more: nothing the detail line already says.

**Done when:** a person can read any receipt at a glance, every pattern's receipt follows one format, and ranges look the same everywhere.

**Decision:** receipts have no line labels, and hold only what the pattern doesn't already say.

**Built:** each pattern marks its key words in its color and draws the chart that suits it: a ring for how often, the daily line with each period’s average for before and after, hourly bars for when, a big number for a rise, curves to compare two bolus splits (`PatternFigure`). Every time and date range is spaced the same way (`formatTimeRange`, `formatMonthDay`).

## 15. Pump activity alongside glucose

**Problem:** the user can't see what the pump is doing right now or why basal stopped: insulin on board in the chart tooltip was only an estimate, basal stops don't say who stopped them, and Sleep and Exercise activity don't show.

**Built:** the pump's own insulin on board in the chart tooltip, uploaded by the patched tconnectsync. Insulin stops (`insulinStops.js`) say why they happened in the chart tooltip (cartridge change with its fills, pump alarm with its name, pump fault, the pump's own suspend for a low, or a plain stop), with a marker where each starts, and are left out of the Rising between meals check for 3 hours after.

**Done when:** the user can see whether Control-IQ or the user stopped each basal stop, and when Sleep or Exercise activity was on.

**Built:** Sleep and Exercise activity show in the chart tooltip with start and end, and as bars with a moon or running-figure icon in the basal panel.

**Decision:** insulin on board shows only in the chart tooltip, as the pump's recorded value and never an estimate. A separate current value was tried and removed.

**Confirmed in the pump data:**

- A user's stop is a Basal Suspension. An automatic pause isn't: it is basal at 0 set by the pump's algorithm. The chart tooltip says "Auto Suspend" with its start and end (no mark on the chart).
- Sleep and Exercise activity already reach Nightscout, with start and duration.

## 16. Extended bolus in progress

**Problem:** while an extended bolus is delivering, the chart tooltip doesn't show how much has been delivered or when delivery is expected to end; the extended part only appears after it finishes.

**Confirmed:** the request events provide the bolus start, split, carbs, and duration; `LidBolusCompleted` provides the delivered Now amount; `LidBolexActivated` provides the Later amount and its delivery start.

**Data and limits:** Nightscout can lose the paired Now entry when it shares a timestamp with the active extended record, so the extended record carries the Now amount, request time, and Later delivery details together. The completed record shares the bolus ID; the app prefers it over the active record, including for early stops. Delivered-so-far for Later is estimated from the planned amount and elapsed time.

**Done when:** the bolus start and Later delivery interval are aligned to their respective pump events; the tooltip shows the Now amount, estimated Later progress, duration, and expected end; the completed record preserves the Now amount and supersedes the active Later state with the final delivered amount and end time.

**Built:** the local tconnectsync patch carries the delivered Now amount and request time with the active Later delivery; the charts show both portions, duration, and expected end, while insulin summaries count delivered Now insulin and only the elapsed Later share while active. Completed extended boluses are allocated over their delivery interval in insulin summaries.

## 17. Cartridge and sensor changes

**Problem:** a bad infusion site can cause highs that look like a dosing problem, and a new sensor can be less accurate on its first day. The app shows no sensor changes, and a cartridge change appears only in the tooltip of the insulin stop it causes.

**Data and limits:** sensor starts and stops reach Nightscout. The pump records cartridge fills, but Nightscout gets only tubing fills.

**Done when:** the user can see on the glucose chart when a cartridge or sensor was changed.

**Decisions:**

- Start with a small marker on the chart for each change. Its design isn't decided.
- A pattern about highs that follow a change can come later.
- Each cartridge change is read from its tubing fill.

**Built (PR 14):** marks on the glucose chart for cartridge, infusion site, sensor and pump settings changes, named in the tooltip. The insulin stop tooltip now labels tubing fills correctly.

## 18. Checks on every pull request

**Problem:** `npm run check` runs only when someone remembers to run it, so nothing stops a failing change from merging.

**Done when:** a GitHub Actions workflow runs `npm run check` on every pull request, and a rule on `main`, turned on in GitHub settings, blocks a merge when it fails. The README line can then go back to "Every change has to pass `npm run check`".

## 19. Gradual move to TypeScript

**Problem:** the app is all JavaScript, so a wrong unit or a missing value in the glucose and insulin math shows up only when the code runs.

**Done when:** the data and math code in `src/lib` is TypeScript, and `npm run check` fails on a type error.

**Decisions:**

- Convert `src/lib` first, then components a few at a time as they're changed. JavaScript and TypeScript run side by side until then.

## Later

- Validate the live Dexcom Share connection over a longer period.
- Expand visual analysis: multi-day overlays, typical-day (AGP-style) view, pattern detection in this app since Nightscout has none.
- Enable Clarity CSV import once live connections are solid.
- Agents that support product development as well as personal reflection.
- Larger touch targets for the range switches (chart hours and summary periods), on touch devices only: they are 32px tall, and 44px would be too big on desktop.
- Show pump targets on the Settings page. tconnectsync uploads 80–200 mg/dL as `target_low` and `target_high`, which doesn't look like the pump's Target BG, so check what it sends before showing them.
- Let users choose mg/dL or mmol/L on the Settings page. The app shows mmol/L only today: readings and Nightscout values are converted with `mgDlToMmolL` in `src/config/glucose.js`, and `GLUCOSE_TARGET.unit` is fixed.
- Let users set their own target range and time-in-range goal, defaulting to 3.9–10 mmol/L and 70%. Dexcom Share sends neither, Nightscout's thresholds default to a narrower 4.4 bottom, and the Tandem Target BG is a dosing target, not a range. Today both are fixed in `src/config/glucose.js`.
- Redesign Settings as a playful, setup-style flow: one question per step (glucose unit, target range) and fill-in-the-blank sentences ("You use a [pump] with a [CGM]"), instead of a plain list. Could also hold the unit and target-range choices above. References in the Inspo folder (2026-12-13).
- Group summaries by measurement, like Glooko: separate sections for Glucose, Bolus Carbs and Insulin instead of one card with a Glucose face and an Insulin & Carbs face. Do it only when a third related data point (beyond Bolus Carbs and Insulin) gives a reason, or when the period switch moves up to control the whole page.
- Let the user answer a possible forgotten bolus ("Did you eat then?"), once an insight or the detector uses the answer.
- Let the user type their own questions about their data in a small chat, answered by an LLM from computed facts only (section 9 rules). Sending data is opt-in, keys stay server-side, payloads carry aggregated facts instead of raw readings, and nothing is kept beyond the local session. Choose the provider then: the hosted Claude API, or a local model for privacy.
- Primary button labels are 3.9:1 on the coral end of `--gradient-brand`, under the 4.5:1 AA target; axe can't measure text on gradients, so the UI check misses it. Kept by choice for now.
- A hosted demo with sample data only, so visitors can try the dashboard without accounts.
