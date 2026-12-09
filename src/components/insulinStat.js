import { INSULIN_UNIT } from '../config/insulin.js';

const INSULIN_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const COPY = Object.freeze({
  insulin: 'Insulin',
  basal: 'Basal',
  manualBolus: 'Manual Bolus',
  automaticBolus: 'Control-IQ Bolus',
});

const insulinAmount = (units) =>
  `${INSULIN_FORMATTER.format(units)} ${INSULIN_UNIT}`;

// The Insulin stat for Today and every history period: the total, with its
// basal, manual bolus and Control-IQ bolus parts on compact lines beneath.
export function insulinStat(insulin, detail) {
  return {
    label: COPY.insulin,
    icon: 'Syringe',
    value: INSULIN_FORMATTER.format(insulin.total),
    unit: INSULIN_UNIT,
    detail,
    parts: [
      `${COPY.basal} ${insulinAmount(insulin.basal)}`,
      `${COPY.manualBolus} ${insulinAmount(insulin.manualBolus)}`,
      `${COPY.automaticBolus} ${insulinAmount(insulin.automaticBolus)}`,
    ],
  };
}
