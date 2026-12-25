import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFromHold, makeHold, HOLD_RULE } from './20-judge-the-hold.js';

test('holding the pace for nearly all of the stretch is a success', () => {
  assert.equal(levelFromHold(60, 60), 'success');
  assert.equal(levelFromHold(52, 60), 'success');
});
test('holding it for half or more is a slip', () => {
  assert.equal(levelFromHold(51, 60), 'slip');
  assert.equal(levelFromHold(30, 60), 'slip');
});
test('holding it for less than half is a fail', () => {
  assert.equal(levelFromHold(29, 60), 'fail');
  assert.equal(levelFromHold(0, 60), 'fail');
});
test('a stretch of zero seconds is not judged', () => {
  assert.throws(() => levelFromHold(0, 0));
});

test('a hold counts seconds in band, and stops at the stretch length', () => {
  let h = makeHold(10);
  h = h.tick(4, true);
  h = h.tick(2, false);
  assert.equal(h.held, 4);
  assert.equal(h.elapsed, 6);
  assert.equal(h.done, false);
  h = h.tick(100, true);
  assert.equal(h.elapsed, 10);
  assert.equal(h.held, 8);
  assert.equal(h.done, true);
  assert.equal(h.level, 'slip');
});

test('practice hold with no easing off is a success', () => {
  let h = makeHold(20);
  h = h.tick(20, true);
  assert.equal(h.level, 'success');
});

test('the rule is written in words', () => {
  assert.match(HOLD_RULE, /85/);
});
