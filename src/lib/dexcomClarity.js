const TIMESTAMP_COLUMN = 'Timestamp (YYYY-MM-DDThh:mm:ss)';
const GLUCOSE_COLUMN = 'Glucose Value (mmol/L)';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (character === '"' && quoted && next === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ',' && !quoted) {
      row.push(field);
      field = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && next === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseDexcomClarity(text) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''));
  const headers = rows[0] ?? [];
  const timestampIndex = headers.indexOf(TIMESTAMP_COLUMN);
  const eventTypeIndex = headers.indexOf('Event Type');
  const glucoseIndex = headers.indexOf(GLUCOSE_COLUMN);

  if (timestampIndex < 0 || eventTypeIndex < 0 || glucoseIndex < 0) {
    throw new Error(
      'This does not look like a Dexcom Clarity CSV export in mmol/L.',
    );
  }

  const readings = rows
    .slice(1)
    .filter(
      (row) =>
        row[eventTypeIndex] === 'EGV' &&
        row[timestampIndex] &&
        row[glucoseIndex],
    )
    .map((row) => ({
      timestamp: new Date(row[timestampIndex]),
      value: Number(row[glucoseIndex]),
    }))
    .filter(
      (reading) =>
        !Number.isNaN(reading.timestamp.getTime()) &&
        Number.isFinite(reading.value),
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  if (!readings.length)
    throw new Error(
      'No timestamped glucose readings were found in this export.',
    );
  return readings;
}
