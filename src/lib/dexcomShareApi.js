async function responseBody(response, fallback) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || fallback);
    error.status = response.status;
    // The form field the error belongs to, when the server names one.
    error.field = body.field;
    throw error;
  }
  return body;
}

export async function getDexcomShareStatus() {
  return responseBody(
    await fetch('/api/dexcom-share/status'),
    'Could not check the Dexcom Share connection.',
  );
}

export async function connectDexcomShare(username, password) {
  return responseBody(
    await fetch('/api/dexcom-share/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
    'Could not connect to Dexcom Share.',
  );
}

export async function getDexcomShareReadings(hours = 24) {
  const body = await responseBody(
    await fetch(`/api/dexcom-share/readings?hours=${hours}`),
    'Could not load Dexcom Share readings.',
  );

  return (body.records || [])
    .map((record) => ({ ...record, timestamp: new Date(record.timestamp) }))
    .filter(
      (reading) =>
        !Number.isNaN(reading.timestamp.getTime()) &&
        Number.isFinite(reading.value),
    )
    .sort((a, b) => a.timestamp - b.timestamp);
}

export async function disconnectDexcomShare() {
  await responseBody(
    await fetch('/api/dexcom-share/disconnect', { method: 'POST' }),
    'Could not disconnect Dexcom Share.',
  );
}
