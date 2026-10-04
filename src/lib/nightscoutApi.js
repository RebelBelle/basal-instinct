const MG_DL_PER_MMOL_L = 18;

async function responseBody(response, fallback) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || fallback);
  return body;
}

export async function getNightscoutProfile() {
  const body = await responseBody(
    await fetch('/api/nightscout/profile'),
    'Could not load Nightscout profile.',
  );
  return body.records || [];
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
      id: record._id,
      timestamp: new Date(Number(record.date) || record.dateString),
      value: Number((Number(record.sgv) / MG_DL_PER_MMOL_L).toFixed(1)),
      trend: record.direction,
      status: record.noise ? `noise-${record.noise}` : 'ok',
    }))
    .filter(
      (reading) =>
        !Number.isNaN(reading.timestamp.getTime()) &&
        Number.isFinite(reading.value),
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  return { records, siteUrl: body.siteUrl };
}

export async function disconnectNightscout() {
  await responseBody(
    await fetch('/api/nightscout/disconnect', { method: 'POST' }),
    'Could not disconnect Nightscout.',
  );
}
export async function getNightscoutTreatments(hours = 24) {
  const body = await responseBody(
    await fetch(`/api/nightscout/treatments?hours=${hours}`),
    'Could not load Nightscout treatments.',
  );
  return body.records || [];
}
