import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newLeg, addSample, legLevel } from './40-judge-the-leg.js';

// one reading a second, like a phone gives
const walk = (samples, pace = 2) => samples.reduce((l, [s, v]) => { for (let i = 0; i < s; i++) l = addSample(l, 1, v, pace); return l; }, newLeg());

test('standing still at a crossing is not counted at all', () => {
  const l = walk([[30, 0], [30, 0.2]]);
  assert.deepEqual(l, { moving: 0, atPace: 0 });
});
test('all moving time at pace is a success; mostly below it is a fail; in between is a slip', () => {
  assert.equal(legLevel(walk([[60, 2.5]])), 'success');
  assert.equal(legLevel(walk([[10, 2.5], [60, 1.0]])), 'fail');
  assert.equal(legLevel(walk([[40, 2.5], [40, 1.0]])), 'slip');
});
test('time at a crossing in the middle does not hurt the level', () => {
  assert.equal(legLevel(walk([[40, 2.5], [90, 0], [40, 2.5]])), 'success');
});
test('a short hop with hardly any movement is a success', () => {
  assert.equal(legLevel(newLeg()), 'success');
  assert.equal(legLevel(walk([[3, 1.0]])), 'success');
});
test('a long gap between readings counts for no more than ten seconds', () => {
  assert.equal(addSample(newLeg(), 600, 3, 2).moving, 10);
});
