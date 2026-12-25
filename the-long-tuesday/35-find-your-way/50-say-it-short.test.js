import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sayOptions, milestoneCrossed, sayMilestone, firstSentence, sayFound } from './50-say-it-short.js';

test('options are said as a kind and a direction, nothing more', () => {
  const s = sayOptions([{ kind: 'green', bearing: 10 }, { kind: 'corner', bearing: 100 }, { kind: 'transit', bearing: 230 }]);
  assert.equal(s, 'Park, north. Corner, east. Subway, southwest.');
  assert.ok(s.split(/\s+/).length <= 8);
});
test('a milestone is said once, as you pass it going in', () => {
  assert.equal(milestoneCrossed(210, 190), 200);
  assert.equal(milestoneCrossed(190, 180), null);
  assert.equal(milestoneCrossed(110, 90), 100);
  assert.equal(milestoneCrossed(60, 40), 50);
  assert.equal(milestoneCrossed(190, 210), null);
  assert.equal(sayMilestone({ kind: 'water' }, 98), 'Water, 320 ft.');
});
test('on finding: the name and one sentence', () => {
  assert.equal(firstSentence('You get there. It closes politely. More.'), 'You get there.');
  assert.equal(firstSentence('No full stop here'), 'No full stop here');
  assert.equal(sayFound('The Spare Moon', 'It rolls. It stops.'), 'The Spare Moon. It rolls.');
});
