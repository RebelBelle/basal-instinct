import { INSULIN_UNIT } from '../config/insulin.js';

const INSULIN_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});
// Today's bolus counts are whole; averages per day keep one decimal.
const COUNT_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

const COPY = Object.freeze({
  insulin: 'Insulin',
  basal: 'Basal',
  bolus: 'Bolus',
  counts: (manual, automatic) =>
    `${manual} manual, ${automatic} Control-IQ boluses`,
});

// "23.4 u · 38%", the share left out when there is no insulin at all.
const amount = (units, share) =>
  `${INSULIN_FORMATTER.format(units)} ${INSULIN_UNIT}${share === null ? '' : ` · ${share}%`}`;

// The Insulin stat for Today and every history period: the total, with
// basal and bolus as units and shares of it, like Tandem Source, and the
// number of manual and Control-IQ boluses, on compact lines beneath.
export function insulinStat(insulin, detail) {
  // Bolus takes the rest, so the two shares always add up to 100%.
  const basalShare =
    insulin.total > 0
      ? Math.round((insulin.basal / insulin.total) * 100)
      : null;
  const bolusShare = basalShare === null ? null : 100 - basalShare;
  return {
    label: COPY.insulin,
    icon: 'Syringe',
    value: INSULIN_FORMATTER.format(insulin.total),
    unit: INSULIN_UNIT,
    detail,
    parts: [
      `${COPY.basal} ${amount(insulin.basal, basalShare)}`,
      `${COPY.bolus} ${amount(insulin.bolus, bolusShare)}`,
      COPY.counts(
        COUNT_FORMATTER.format(insulin.manualBoluses),
        COUNT_FORMATTER.format(insulin.automaticBoluses),
      ),
    ],
  };
}
