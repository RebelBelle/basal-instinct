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
- **Nightscout (insulin pump data and glucose history).** A Tandem t:slim syncs basal, bolus, suspension, and Temp Rate events to a local Nightscout site through tconnectsync. The glucose chart layers these onto Dexcom readings: basal bars, Temp Basal overlay, bolus markers, extended-bolus delivery bars, and insulin on board, whose newest value also shows under the legend. Correlation happens in this app (`mergeTreatments`, `tempBasal`). Users connect it in the connection wizard or from the Account Menu; running Nightscout and tconnectsync locally is covered in [AGENTS.md](AGENTS.md#run-nightscout-locally).
  - **History, not now.** When the CGM sensor is paired with the pump, tconnectsync also uploads its glucose readings, so Nightscout is the source for glucose older than 24 hours. Dexcom Share stays the source for the current reading and the last 24 hours. Share cannot look further back, and Nightscout readings arrive in pump batches that are usually about an hour old and can lag by several hours, so neither can do the other's job.
  - **Urgent low comes from Nightscout.** The current reading shows Urgent Low below the user's Nightscout urgent-low threshold (`BG_LOW`). Dexcom Share sends no thresholds, so without Nightscout every reading below range is Low; the app never picks its own urgent-low number.
  - **Nightscout is the store.** Basal Instinct keeps no copy of health data. It reads history from Nightscout on demand and holds it in memory only. How long history lasts is up to the user's Nightscout site. Users bring their own Nightscout site and a read-only token; Basal Instinct never creates Nightscout accounts.
- **Sample data.** Realistic readings for demos and the signed-out state.
- **Dexcom Clarity CSV import.** Implemented but hidden behind `DATA_SOURCE_FEATURES.clarityCsvImport`.
- **Apple Health (possible future source).** HealthKit is unavailable to a browser app, so support would need a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

The Temp Rate percentage is exact when the locally patched tconnectsync uploads the pump's `tempRate` and `profileBasalRate` (see [AGENTS.md](AGENTS.md#run-nightscout-locally)). Entries without those fields, such as data uploaded before the patch, fall back to an estimate from the delivered rate and the Nightscout profile active at the time, shown with a `~`.

### Calculated Values

**Rule:** show the value a source records, as it is. Use a formula only when no source records the value. Before adding one, check the raw pump events too, because tconnectsync doesn't upload every field.

These formulas stay, because no source supplies the value:

| Value                          | Formula                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| mmol/L                         | mg/dL × 0.0555, to one decimal                                                                    |
| Average glucose                | Mean of the readings                                                                              |
| GMI                            | 3.31 + 0.02392 × average glucose in mg/dL (Bergenstal et al., 2018)                               |
| Time in range, below and above | Share of readings from 3.9 to 10.0 mmol/L, below 3.9 and above 10.0                               |
| Part of day, over several days | Mean of each day's shares, for days with at least 70% sensor wear in that part                    |
| Sensor wear                    | Readings received ÷ readings expected (one every 5 minutes)                                       |
| Recent change                  | Latest reading − the reading about 15 minutes before it                                           |
| Meal rise                      | Highest reading within 3 hours of the meal, or until the next meal − the reading nearest the meal |
| Total insulin                  | Basal + boluses                                                                                   |
| Insulin and carbs per day      | Totals of the 24-hour stretches with enough pump data ÷ the number of those stretches             |
| Temp Rate %                    | `tempRate` ÷ `profileBasalRate`, both recorded by the pump                                        |
| Patterns                       | Counts and shares of the readings and boluses above, with thresholds in `src/config/patterns.js`  |

**Boluses sent from the phone:** the pump records no carb ratio or correction factor with these. Only boluses entered on the pump carry them. For a phone bolus, the app uses the setting from the last pump profile synced before it. That value can be wrong if you changed the setting and the change had not synced yet. This happened from September 28 to October 2, 2026: the sync was off, so the app still used the old carb ratio.

**One exception:** the pump records how much of a running extended bolus it has delivered, about every 5 minutes. The app still estimates it as planned amount × time elapsed ÷ duration, because pump records can arrive an hour late.

## Plan

The roadmap and the Later list are in [PLAN.md](PLAN.md).

## References

- **Luka Mini:** a small, glanceable current-glucose experience on macOS.
- **Diabetes Cockpit:** retrospective glucose combined with carbs, insulin, activity, sleep, and other context through Apple Health or Nightscout rather than directly from Dexcom.

## Look, Feel and Voice

Brand, visual language, and voice are defined in [DESIGN.md](DESIGN.md). This file covers what the product does and for whom.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Maintain sufficient contrast, full keyboard access, visible focus states, reduced-motion support, and readable text sizing. Charts and glucose states must provide labels, icons, patterns, or text alternatives so meaning never depends on color alone. Touch targets should remain comfortably usable on mobile devices.
