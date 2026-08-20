# Basal Instinct

A calm, one-page glucose dashboard built with React, Vite, and Lucide icons.

## Run locally

```bash
npm install
npm run dev
```

The dashboard supports near-real-time Dexcom Share data, sample data, and local Dexcom Clarity CSV imports. It does not provide medical advice or replace CGM alerts.

## Connect live Dexcom Share data

1. Turn on Share in the Dexcom mobile app and configure at least one follower.
2. Add a long random `BASAL_INSTINCT_SESSION_SECRET` to `.env.local`.
3. Start the app, choose **Connect live Dexcom**, and enter the credentials for the outside-US Dexcom account.

Dexcom Share is an unofficial and unsupported integration. Credentials are sent only to the server, encrypted in a git-ignored local session file, and never stored in browser JavaScript. Authentication failures are not automatically retried. Basal Instinct refreshes once per minute, marks old readings stale, and must not be used as an alarm or dosing system.

Nightscout support is retained as dormant, unvalidated adapter code and is not exposed in the interface. See [docs/NIGHTSCOUT.md](docs/NIGHTSCOUT.md) before enabling it.

## Integration references

- **Luka Mini** is the benchmark for a very small, glanceable current-glucose experience on macOS.
- **Diabetes Cockpit** is a useful model for combining retrospective glucose with carbs, insulin, activity, sleep, and other context. It reads from Apple Health or Nightscout rather than directly from Dexcom.
- Apple Health is a possible future source, but HealthKit is unavailable to a browser app. Supporting it would require a native Apple-platform companion or an explicit export/import workflow. Dexcom also sends glucose to Apple Health with a delay.

## Engineering guidance

Reusable development and agent conventions live in [docs/ENGINEERING_RULES.md](docs/ENGINEERING_RULES.md). The rules are intentionally project-agnostic so they can be copied into future apps.

## Direction

- Validate the experimental Dexcom Share connection with live data
- Replace sample readings with a normalized glucose data layer
- Add accessible, interactive data visualizations
- Explore development and glucose-reflection agents with clear safety boundaries
