import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timeInRangeTone, toneClass } from '../../src/lib/tones.js';

test('rates time in range by the percentage shown', () => {
  assert.equal(timeInRangeTone(0.696), 'tone-success');
  assert.equal(timeInRangeTone(0.69), 'tone-warning');
  assert.equal(timeInRangeTone(0.5), 'tone-warning');
  assert.equal(timeInRangeTone(0.49), 'tone-danger');
});

test('names the tone of a glucose state', () => {
  assert.equal(toneClass('low'), 'tone-danger');
  assert.equal(toneClass('in-range'), 'tone-success');
});
