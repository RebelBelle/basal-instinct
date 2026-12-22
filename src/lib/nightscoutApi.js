import { mgDlToMmolL } from '../config/glucose.js';

async function responseBody(response, fallback) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    // `field` names the form field the error belongs to, if any.
    throw Object.assign(new Error(body.error || fallback), {
      field: body.field,
    });
  return body;
}

export async function getNightscoutProfile() {
  const body = await responseBody(
    await fetch('/api/nightscout/profile'),
    'Could not load Nightscout profile.',
  );
  return body.records || [];
}

// Urgent low from the user's Nightscout settings (BG_LOW), in mmol/L, or
// null when Nightscout doesn't report one.
export async function getNightscoutUrgentLow() {
  const { thresholds } = await responseBody(
    await fetch('/api/nightscout/thresholds'),
    'Could not load Nightscout thresholds.',
  );
  const urgentLow = Number(thresholds?.bgLow);
  return Number.isFinite(urgentLow) && urgentLow > 0
    ? mgDlToMmolL(urgentLow)
    : null;
}

export async function getNightscoutStatus() {
  return responseBody(
    await fetch('/api/nightscout/status'),
    'Could not check the Nightscout connection.',
  );
}

export async function connectNightscout(siteUrl, token) {
  return responseBody(
    await fetch('/api/nightscout/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteUrl, token }),
    }),
    'Could not connect to Nightscout.',
  );
}

export async function getNightscoutReadings(hours = 24) {
  const body = await responseBody(
    await fetch(`/api/nightscout/readings?hours=${hours}`),
    'Could not load Nightscout readings.',
  );

  const records = (body.records || [])
    .map((record) => ({
      timestamp: new Date(Number(record.date) || record.dateString),
      value: mgDlToMmolL(Number(record.sgv)),
      trend: record.direction,
      status: record.noise ? `noise-${record.noise}` : 'ok',
    }))
    .filter(
      (reading) =>
        !Number.isNaN(reading.timestamp.getTime()) &&
        Number.isFinite(reading.value),
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  return {
    records,
    siteUrl: body.siteUrl,
    hasEarlierReadings: Boolean(body.hasEarlierReadings),
  };
}

export async function disconnectNightscout() {
  await responseBody(
    await fetch('/api/nightscout/disconnect', { method: 'POST' }),
    'Could not disconnect Nightscout.',
  );
}
// `eventType` narrows long ranges to one kind of treatment, such as boluses.
export async function getNightscoutTreatments(hours = 24, eventType = '') {
  const query = new URLSearchParams({ hours });
  if (eventType) query.set('eventType', eventType);
  const body = await responseBody(
    await fetch(`/api/nightscout/treatments?${query}`),
    'Could not load Nightscout treatments.',
  );
  return body.records || [];
}

// The pump's own insulin on board records, as { created_at, units }.
export async function getNightscoutInsulinOnBoard(hours) {
  const body = await responseBody(
    await fetch(`/api/nightscout/insulin-on-board?hours=${hours}`),
    'Could not load insulin on board.',
  );
  return body.records || [];
}
