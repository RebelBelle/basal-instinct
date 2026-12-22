// Fake API responses so the checks can open the signed-in dashboard without
// real Dexcom or Nightscout accounts. Readings are synthetic, not anyone's data.

import { MMOL_L_PER_MG_DL } from '../../src/config/glucose.js';
import {
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
} from '../../src/config/insulin.js';

const FIVE_MINUTES = 5 * 60 * 1000;

function syntheticReadings(hours = 24) {
  const end = Date.now();
  const count = hours * 12;
  return Array.from({ length: count + 1 }, (_, index) => {
    const hour = index / 12;
    // Covers low, in-range and high so every state color gets checked.
    const value = 7 + 5 * Math.sin(hour / 2.2) - 1.5 * Math.cos(hour * 1.3);
    return {
      timestamp: new Date(end - (count - index) * FIVE_MINUTES).toISOString(),
      value: Number(Math.max(2.6, value).toFixed(1)),
      trend: 'Flat',
      status: 'ok',
    };
  });
}

// A pump profile from `daysAgo`, in the shape tconnectsync uploads. The
// afternoon carb ratio differs between the two used.
function syntheticProfile(daysAgo) {
  const at = (time, value) => ({
    time,
    timeAsSeconds: Number(time.slice(0, 2)) * 3600,
    value,
  });
  return {
    defaultProfile: 'Pump',
    created_at: new Date(Date.now() - daysAgo * 24 * 3600 * 1000).toISOString(),
    enteredBy: 'Pump (tconnectsync)',
    store: {
      Pump: {
        dia: '5.0',
        units: 'mg/dl',
        basal: [at('00:00', 0.9), at('06:00', 1.1), at('21:00', 1)],
        carbratio: [at('00:00', 10), at('15:00', daysAgo ? 10 : 8)],
        sens: [at('00:00', 45)],
      },
    },
  };
}

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

// Signed out: Dexcom is configured but not connected, no pump.
export async function mockSignedOut(page) {
  await page.route('**/api/dexcom-share/status', (route) =>
    json(route, { configured: true, connected: false }),
  );
  await page.route('**/api/nightscout/**', (route) =>
    json(route, { error: 'Not configured' }, 404),
  );
}

// Signed in: Dexcom connected with a day of readings, plus Nightscout with
// 10 days of history so Steady Days and the summary periods have data.
export async function mockSignedIn(page) {
  const extendedStart = Date.now() - 90 * 60 * 1000;
  // Registered first: Playwright tries the last matching route first
  await page.route('**/api/nightscout/**', (route) =>
    json(route, { records: [], thresholds: {} }),
  );
  await page.route('**/api/nightscout/status', (route) =>
    json(route, { configured: true, connected: true, available: true }),
  );
  // Nightscout's default alarm thresholds in mg/dL, so the 2.6 reading shows
  // the Urgent Low state
  await page.route('**/api/nightscout/thresholds', (route) =>
    json(route, {
      thresholds: {
        bgHigh: 260,
        bgTargetTop: 180,
        bgTargetBottom: 80,
        bgLow: 55,
      },
    }),
  );
  await page.route('**/api/nightscout/readings**', (route) =>
    json(route, {
      records: syntheticReadings(10 * 24).map(({ timestamp, value }) => ({
        date: Date.parse(timestamp),
        sgv: Math.round(value / MMOL_L_PER_MG_DL),
      })),
      hasEarlierReadings: true,
    }),
  );
  // Manual boluses with carbs every 6 hours, so the Patterns card has
  // bolus checks to show
  await page.route('**/api/nightscout/treatments**', (route) =>
    json(route, {
      records: Array.from({ length: 4 * 10 }, (_, index) => ({
        eventType: INSULIN_BOLUS_EVENT_TYPE,
        created_at: new Date(
          Date.now() - (index * 6 + 4) * 60 * 60 * 1000,
        ).toISOString(),
        insulin: 3,
        carbs: 40,
      })).concat({
        bolusStartedAt: new Date(extendedStart - 2 * 60 * 1000).toISOString(),
        eventType: INSULIN_BOLUS_EVENT_TYPE,
        created_at: new Date(extendedStart).toISOString(),
        extendedNowAt: new Date(extendedStart).toISOString(),
        extendedNowDelivered: 2,
        insulin: 0,
        carbs: 40,
        notes: 'Extended Bolus',
        extendedActive: true,
        extendedBolusId: 'active-fixture',
        extendedEnd: new Date(extendedStart + 180 * 60 * 1000).toISOString(),
        extendedRequested: 3,
        extendedStart: new Date(extendedStart).toISOString(),
      }),
    }),
  );
  // Hourly basal at 1 u/hr. Registered after boluses so it matches first.
  await page.route(
    (url) =>
      url.pathname === '/api/nightscout/treatments' &&
      url.searchParams.get('eventType') === INSULIN_BASAL_EVENT_TYPE,
    (route) =>
      json(route, {
        records: Array.from({ length: 10 * 24 }, (_, index) => ({
          created_at: new Date(
            Date.now() - (index + 1) * 60 * 60 * 1000,
          ).toISOString(),
          duration: 60,
          rate: 1,
        })),
      }),
  );
  // The pump's own insulin on board every 10 minutes, the newest 30 minutes old
  await page.route('**/api/nightscout/insulin-on-board**', (route) =>
    json(route, {
      records: Array.from({ length: 24 * 6 }, (_, index) => ({
        created_at: new Date(
          Date.now() - (30 + index * 10) * 60 * 1000,
        ).toISOString(),
        units: Number((2.35 + (index % 12) * 0.2).toFixed(2)),
      })),
    }),
  );
  // Two pump profiles a week apart, so Settings shows a change
  await page.route('**/api/nightscout/profile', (route) =>
    json(route, { records: [7, 0].map(syntheticProfile) }),
  );
  await page.route('**/api/dexcom-share/status', (route) =>
    json(route, { configured: true, connected: true }),
  );
  await page.route('**/api/dexcom-share/readings**', (route) =>
    json(route, { records: syntheticReadings() }),
  );
}
