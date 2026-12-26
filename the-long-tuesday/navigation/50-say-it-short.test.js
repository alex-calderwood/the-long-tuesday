import { test } from 'node:test';
import assert from 'node:assert/strict';
import { milestoneCrossed, sayMilestone } from './50-say-it-short.js';

test('a milestone is said once, as you pass it going in', () => {
  assert.equal(milestoneCrossed(210, 190), 200);
  assert.equal(milestoneCrossed(190, 180), null);
  assert.equal(milestoneCrossed(110, 90), 100);
  assert.equal(milestoneCrossed(60, 40), 50);
  assert.equal(milestoneCrossed(190, 210), null);
  assert.equal(sayMilestone({ kind: 'water' }, 98), 'Water, 320 ft.');
});
