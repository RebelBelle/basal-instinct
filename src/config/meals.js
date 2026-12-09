// A meal is a manual bolus with carbs: tconnectsync sends no separate meal
// entries, so a meal's time is its bolus time. Its rise is read from the
// glucose reading nearest the bolus (within `startToleranceMinutes`) to the
// highest reading in the next `windowMinutes`, cut short by the next meal.
// A rise needs `minWear` of the readings its window should hold, so a sensor
// gap can't hide the peak. A highest reading less than `minRise` mmol/L above
// the meal's reading is no clear rise: within sensor noise, and in real data
// mostly the reading at the meal itself while glucose was falling.
// Unit of carbs on bolus records.
export const MEAL_CARB_UNIT = 'g';

export const MEAL_RISE = Object.freeze({
  windowMinutes: 180,
  startToleranceMinutes: 10,
  minWear: 0.7,
  minRise: 1,
});
