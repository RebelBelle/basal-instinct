const INSULIN_UNITS_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});
const INSULIN_RATE_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

const INSULIN_ON_BOARD_FORMATTER = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInsulinUnits(units) {
  return INSULIN_UNITS_FORMATTER.format(units);
}

export function formatInsulinRate(rate) {
  return INSULIN_RATE_FORMATTER.format(rate);
}

// One decimal: the estimate isn't exact to the hundredth.
export function formatInsulinOnBoard(units) {
  return INSULIN_ON_BOARD_FORMATTER.format(units);
}
