const INSULIN_UNITS_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});
const INSULIN_RATE_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

export function formatInsulinUnits(units) {
  return INSULIN_UNITS_FORMATTER.format(units);
}

export function formatInsulinRate(rate) {
  return INSULIN_RATE_FORMATTER.format(rate);
}
