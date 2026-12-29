import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locationAnswer, planWalk, keyboardInset, isStep, STEPS } from './52-set-up-a-run.js';

test('while the phone is asking or still looking there is no answer; granted with a position is yes; a no is carried on without', () => {
  for (const status of ['idle', 'asking', 'unavailable', 'timeout']) assert.equal(locationAnswer(status, false), null);
  assert.equal(locationAnswer('granted', false), null, 'no position yet');
  assert.deepEqual(locationAnswer('granted', true), { shared: true });
  for (const status of ['declined', 'blocked', 'insecure', 'unsupported']) assert.deepEqual(locationAnswer(status, false), { shared: false, why: status });
});

const sample = { lat: 1, lon: 2, name: 'Sample' }, address = { name: 'Library', lat: 3, lon: 4 }, last = { lat: 5, lon: 6 };
test('the walk fits what was given', () => {
  assert.deepEqual(planWalk({ shared: true, picked: address, last, sample }), { dest: address, start: null });
  assert.deepEqual(planWalk({ shared: true, picked: null, last, sample }), { dest: null, start: null });
  // With no location the walk is simulated: it starts at the address, else where the last walk ended, else the sample place.
  assert.deepEqual(planWalk({ shared: false, picked: address, last, sample }), { dest: null, start: { lat: 3, lon: 4 } });
  assert.deepEqual(planWalk({ shared: false, picked: null, last, sample }), { dest: null, start: last });
  assert.deepEqual(planWalk({ shared: false, picked: null, last: null, sample }), { dest: null, start: { lat: 1, lon: 2 } });
});

test('a keyboard is up when the page shows much less than its height while something is being typed', () => {
  assert.equal(keyboardInset({ inner: 844, height: 508, typing: true, scale: 1 }), 336);
  assert.equal(keyboardInset({ inner: 844, height: 780, typing: true, scale: 1 }), 0, 'a toolbar');
  assert.equal(keyboardInset({ inner: 844, height: 508, typing: false, scale: 1 }), 0);
  assert.equal(keyboardInset({ inner: 844, height: 422, typing: true, scale: 2 }), 0, 'zoomed in, not typed');
});

test('setting up a run is three steps', () => {
  assert.deepEqual(STEPS, ['stepLocation', 'stepAddress', 'stepPace']);
  assert.ok(STEPS.every(isStep) && !isStep('home'));
});
