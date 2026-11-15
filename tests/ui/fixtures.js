// Fake API responses so the checks can open the signed-in dashboard without
// real Dexcom or Nightscout accounts. Readings are synthetic, not anyone's data.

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

// Signed in: Dexcom connected with a day of readings, no pump.
export async function mockSignedIn(page) {
  await page.route('**/api/dexcom-share/status', (route) =>
    json(route, { configured: true, connected: true }),
  );
  await page.route('**/api/dexcom-share/readings**', (route) =>
    json(route, { records: syntheticReadings() }),
  );
  await page.route('**/api/nightscout/**', (route) =>
    json(route, { error: 'Not configured' }, 404),
  );
}
