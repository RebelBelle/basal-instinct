# Basal Instinct

## Register

product

## Users

Basal Instinct is initially for its creator, a person with Type 1 diabetes who wants to understand their blood sugar throughout the day without navigating a dense clinical interface. It may later support other people with diabetes who want the same calm, legible overview.

The primary job is to check the current glucose state quickly, understand the recent direction and daily context, and eventually receive useful, carefully framed insights from connected health data and LLM agents.

## Product Purpose

Basal Instinct turns continuous glucose data into a clear one-page view. The current prototype supports Dexcom Share data, realistic sample data, and local Dexcom Clarity CSV imports. Further work includes validating the experimental live connection, expanding visual analysis, and exploring agents that can support both product development and personal glucose reflection.

The initial live-data prototype uses the unofficial Dexcom Share service because the official Dexcom API delays mobile-uploaded data outside the US. The creator's Canadian Dexcom account uses the outside-US Share environment. Nightscout adapter code is retained but remains disabled and absent from the interface until it can be tested against a real site; read [docs/NIGHTSCOUT.md](docs/NIGHTSCOUT.md) before enabling it. Luka Mini is a reference for a small, glanceable current-glucose experience on macOS. Diabetes Cockpit is a reference for combining retrospective glucose with carbs, insulin, activity, sleep, and other context through Apple Health or Nightscout rather than directly from Dexcom.

Apple Health remains a possible future source. HealthKit is unavailable directly to a browser app, so support would require a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

Basal Instinct does not provide medical advice, replace CGM alerts, or serve as an alarm or dosing system. Local setup and Dexcom connection instructions live in [AGENTS.md](AGENTS.md#local-development).

Success means the user can understand what is happening at a glance, explore patterns without feeling overwhelmed, and distinguish measured facts from generated interpretation.

Basal Instinct does not provide meal, insulin, exercise, or general event entry. Dedicated diabetes-management tools already serve that workflow; this product stays focused on viewing glucose state and patterns.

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
