import { test } from 'node:test';
import assert from 'node:assert/strict';
import { milestoneCrossed, sayMilestone, sayStop } from './50-say-it-short.js';

test('a milestone is said once, as you pass it going in', () => {
  assert.equal(milestoneCrossed(210, 190), 200);
  assert.equal(milestoneCrossed(190, 180), null);
  assert.equal(milestoneCrossed(110, 90), 100);
  assert.equal(milestoneCrossed(60, 40), 50);
  assert.equal(milestoneCrossed(190, 210), null);
  assert.equal(sayMilestone({ kind: 'water' }, 98), 'Water, 320 ft.');
});
test('a Sighting says where it is from the way you are going, and what you can do', async () => {
  const { sayWhere, sayChoice } = await import('./50-say-it-short.js');
  const s = { side: 'right', angle: 80, kind: 'corner', name: 'Elm Street & Pine Street' };
  assert.equal(sayWhere(s), 'On your right, at the corner of Elm Street & Pine Street');
  assert.equal(sayWhere({ ...s, side: 'left', angle: 40, kind: 'food', name: 'Deli' }), 'Ahead on the left, at Deli');
  assert.equal(sayWhere({ ...s, label: 'Road', name: 'Quiet Road' }), 'On your right, on Quiet Road');
  assert.equal(sayWhere({ ...s, kind: 'art', name: '' }), 'On your right');
  assert.equal(sayChoice(s), 'Turn right to go there, or keep going.');
  assert.equal(sayChoice({ ...s, side: 'left' }), 'Turn left to go there, or keep going.');
  assert.equal(sayChoice({ ...s, turn: { name: 'Elm Street' } }), 'Turn right on Elm Street to go there, or keep going.');
  assert.equal(sayChoice({ ...s, turn: { name: 'Elm Street' } }, 91), 'In 300 ft, turn right on Elm Street to go there, or keep going.');
  assert.equal(sayChoice(s, 20), 'Turn right to go there, or keep going.', 'at the corner, only the turn');
});

test('a stop says its own name, and reaching it says what is next', () => {
  assert.equal(sayMilestone({ kind: 'stop', name: 'Cafe' }, 100), sayMilestone({ kind: 'dest', name: 'Cafe' }, 100));
  assert.equal(sayStop(1, 'Cafe', 'Park', 45), 'Stop 1, Cafe. Next, Park, northeast.');
});
