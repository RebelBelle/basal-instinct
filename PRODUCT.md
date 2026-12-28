# Basal Instinct

## Register

product

## Users

Basal Instinct is for people with Type 1 diabetes who want to understand their blood sugar throughout the day without navigating a dense clinical interface.

The primary job is to check the current glucose state quickly, understand the recent direction and daily context, and eventually receive useful, carefully framed insights from connected health data and LLM agents.

## Product Purpose

Basal Instinct turns continuous glucose data into a clear one-page view. Success means the user can understand what is happening at a glance, explore patterns without feeling overwhelmed, and distinguish measured facts from generated interpretation.

## Product Boundaries

Basal Instinct does not provide medical advice, replace CGM alerts, or serve as an alarm or dosing system. It does not provide meal, insulin, exercise, or general event entry; dedicated diabetes-management tools already serve that workflow, and this product stays focused on viewing glucose state and patterns.

An improvement never hides its cost: when a settings change raises time below range by 2 points or more, Patterns says so in the result, even within goal. A settings result always shows all three ranges before and after.

## Data Sources

Setup for each source is in [AGENTS.md](AGENTS.md#dexcom-and-nightscout-setup).

- **Dexcom Share (primary glucose feed).** Live readings through the unofficial Share service, because the official Dexcom API delays mobile-uploaded data outside the US. Accounts outside the US use the outside-US Share environment. Still experimental, unofficial and unsupported.
  - **Freshness.** The dashboard refreshes once per minute and marks old readings stale.
  - **Sign-in.** Credentials go to the local server and stay in an encrypted, git-ignored session file, never in browser storage. A failed sign-in isn't retried automatically.
- **Nightscout (insulin pump data and glucose history).** A Tandem t:slim pump can sync basal, bolus, suspension, and Temp Rate events to a local Nightscout site through tconnectsync. The glucose chart layers these onto Dexcom readings: basal bars, Temp Basal overlay, bolus markers, extended-bolus delivery bars, marks for cartridge, infusion site, sensor and pump settings changes, and in the tooltip: insulin on board, "Auto Suspend" when the pump does that, and Sleep or Exercise Activity, which the basal panel also shows as bars. Correlation happens in this app (`mergeTreatments`, `tempBasal`). Users connect it in the connection wizard or from the Account Menu.
  - **History, not now.** When the CGM sensor is paired with the pump, tconnectsync also uploads its glucose readings, so Nightscout is the source for glucose older than 24 hours. Dexcom Share stays the source for the current reading and the last 24 hours. Share cannot look further back, and Nightscout readings arrive in pump batches that are usually about an hour old and can lag by several hours, so neither can do the other's job.
  - **Urgent low comes from Nightscout.** The current reading shows Urgent Low below the user's Nightscout urgent-low threshold (`BG_LOW`). Dexcom Share sends no thresholds, so without Nightscout every reading below range is Low; the app never picks its own urgent-low number.
  - **Nightscout is the store.** Basal Instinct keeps no copy of health data. It reads history from Nightscout on demand and holds it in memory only. How long history lasts is up to the user's Nightscout site. Users bring their own Nightscout site and a read-only token; Basal Instinct never creates Nightscout accounts.
- **Sample data.** Realistic readings for demos and the signed-out state.
- **Dexcom Clarity CSV import.** Implemented but hidden behind `DATA_SOURCE_FEATURES.clarityCsvImport`.
- **Apple Health (possible future source).** HealthKit is unavailable to a browser app, so support would need a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

## Pump Data Semantics

The locally patched tconnectsync uploads these pump values, which the standard version leaves out:

- **Temp Rate:** the Temp Rate and the profile's basal rate, with each basal entry. Entries without them fall back to an estimated percentage, from the delivered rate and the Nightscout profile active at the time, shown with a `~`.
- **Meal and correction split:** how much of a standard bolus the pump suggested for the meal and for the correction. On an Override bolus the two don't add up to the insulin given.
- **Bolus time:** when the bolus was requested. The app uses this time. The record's own time is when delivery finished.
- **Carb ratio and correction factor:** the settings the pump used for that bolus. Boluses sent from the phone record neither.
- **Basal total:** the pump's running total since midnight. Without it, the app shows no basal total.
- **Insulin on board:** the pump's own value, about every 10 minutes (hourly while it is zero) when each standard bolus finished, that bolus included, and when an extended bolus starts its later part and finishes. The chart tooltip shows the last value recorded by the hovered time, and nothing once that value is over 15 minutes old (65 minutes at zero). It is never estimated.
- **Scheduled sleep end:** while a scheduled sleep is running, when its schedule ends it. A manual sleep or exercise has no known end, so the app shows "Now".
- **Real event times:** stored times are right even when the pump clock is off (daylight saving, travel).
- **Settings changes:** dated by when they were made on the pump, not when the sync noticed them.

**Boluses sent from the phone:** the app uses the setting from the last pump profile synced before the bolus. That value can be wrong if the setting changed and the change had not synced yet.

### Extended Boluses

An extended bolus delivers part now and the rest later. It is stored as an active record when it starts and a completed one when it ends, and both carry the meal's carbs and the Now amount. The app uses the completed record once it exists, so nothing is counted twice.

- The meal and bolus are marked at the time of the request.
- While it runs, the Now amount counts as delivered and only the Later amount is estimated.
- If it is stopped early, the amount delivered and the amount requested are both kept.

## Insulin Calculations and Interpretation

**Rule:** show the value a source records, as it is. Use a formula only when no source records the value. Before adding one, check the raw pump events too, because tconnectsync doesn't upload every field.

These formulas stay, because no source supplies the value:

| Value                          | Formula                                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| mmol/L                         | mg/dL × 0.0555, to one decimal                                                                      |
| Average glucose                | Mean of the readings                                                                                |
| GMI                            | 3.31 + 0.02392 × average glucose in mg/dL (Bergenstal et al., 2018)                                 |
| Time in range, below and above | Share of readings from 3.9 to 10.0 mmol/L, below 3.9 and above 10.0                                 |
| Range dates                    | First and last date of the period's window. "7 days" is the last 168 hours, so it can touch 8 dates |
| Part of day, over several days | Mean of each day's shares, for days with at least 70% sensor wear in that part                      |
| Sensor wear                    | Readings received ÷ readings expected (one every 5 minutes)                                         |
| Recent change                  | Latest reading − the reading about 15 minutes before it                                             |
| Meal rise                      | Highest reading within 3 hours of the meal, or until the next meal − the reading nearest the meal   |
| Total insulin                  | Basal + boluses                                                                                     |
| Insulin and carbs per day      | Totals of the 24-hour stretches with enough pump data ÷ the number of those stretches               |
| Temp Rate %                    | `tempRate` ÷ `profileBasalRate`, both recorded by the pump                                          |
| Patterns                       | Counts and shares of the readings and boluses above, with thresholds in `src/config/patterns.js`    |

**One exception:** the pump records how much of a running extended bolus it has delivered, about every 5 minutes. The app still estimates it as planned amount × time elapsed ÷ duration, because pump records can arrive an hour late.

## Historical Data and Backfilling

- **Gaps fill themselves.** Docker or the Mac being off is normal. Everything missed, for a gap of any length, arrives within about an hour of Docker running again.
- **How far back:** as far as Tandem still holds the pump's data.
- **Older records:** a newly added pump value reaches past days only through a backfill.

## Data Limitations and Provenance

- **Delay:** pump data usually arrives about an hour late, so the newest boluses and basal can be missing.
- **No sensor, no glucose history:** past glucose comes from the pump, so stretches without a sensor session stay empty. Dexcom Share can't fill them, because it returns only the last 24 hours.
- **Settings during a gap:** if settings change more than once, only the final ones are stored. The pump's edit records hold every version, so the ones in between could be rebuilt.
- **Normal gap or real problem:** a gap while Docker is off or has just started is normal. Data that stays old while everything runs means the sync or the phone upload has stopped ([health check](AGENTS.md#health-check)).

## Plan

The roadmap and the Later list are in [PLAN.md](PLAN.md).

## References

- **Luka Mini:** a small, glanceable current-glucose experience on macOS.
- **Diabetes Cockpit:** retrospective glucose combined with carbs, insulin, activity, sleep, and other context through Apple Health or Nightscout rather than directly from Dexcom.

## Look, Feel and Voice

Brand, visual language, and voice are defined in [DESIGN.md](DESIGN.md). This file covers what the product does and for whom.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Maintain sufficient contrast, full keyboard access, visible focus states, reduced-motion support, and readable text sizing. Charts and glucose states must provide labels, icons, patterns, or text alternatives so meaning never depends on color alone. Touch targets should remain comfortably usable on mobile devices.
