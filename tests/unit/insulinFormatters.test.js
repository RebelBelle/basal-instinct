import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatInsulinRate,
  formatInsulinUnits,
} from '../../src/lib/insulinFormatters.js';

const units = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const rates = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

test('insulin unit amounts trim unnecessary decimal zeroes', () => {
  assert.equal(formatInsulinUnits(0), units.format(0));
  assert.equal(formatInsulinUnits(6), units.format(6));
  assert.equal(formatInsulinUnits(9.1), units.format(9.1));
  assert.equal(formatInsulinUnits(5.6), units.format(5.6));
  assert.equal(formatInsulinUnits(1.25), units.format(1.25));
});

test('insulin rates keep one decimal place of precision without a trailing zero', () => {
  assert.equal(formatInsulinRate(1), rates.format(1));
  assert.equal(formatInsulinRate(0.9), rates.format(0.9));
});
