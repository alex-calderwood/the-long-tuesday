import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locationAnswer, planWalk, keyboardInset, isStep, STEPS } from './52-set-up-a-run.js';

test('while the phone is asking or still looking there is no answer; granted with a position is yes; a no is carried on without', () => {
  for (const status of ['idle', 'asking', 'unavailable', 'timeout']) assert.equal(locationAnswer(status, false), null);
  assert.equal(locationAnswer('granted', false), null, 'no position yet');
  assert.deepEqual(locationAnswer('granted', true), { shared: true });
  for (const status of ['declined', 'blocked', 'insecure', 'unsupported']) assert.deepEqual(locationAnswer(status, false), { shared: false, why: status });
});

const sample = { lat: 1, lon: 2, name: 'Sample' }, library = { name: 'Library', lat: 3, lon: 4 }, park = { name: 'Park', lat: 3.01, lon: 4 }, last = { lat: 5, lon: 6 }, here = { lat: 7, lon: 8 };
test('the walk fits what was given', () => {
  const plan = (o) => planWalk({ here, places: [], loop: true, last, sample, ...o });
  assert.deepEqual(plan({ shared: true, places: [library], loop: false }), { trip: { dest: library, stops: [] }, start: null });
  assert.deepEqual(plan({ shared: true }), { trip: { dest: { name: 'the start', ...here, home: true }, stops: [] }, start: null });
  // With no location the walk is simulated: it starts at the first place, else where the last walk ended, else the sample place.
  assert.deepEqual(plan({ shared: false, places: [library, park] }), { trip: { dest: { ...library, home: true }, stops: [park] }, start: { lat: 3, lon: 4 } });
  assert.deepEqual(plan({ shared: false }), { trip: null, start: last });
  assert.deepEqual(plan({ shared: false, last: null }), { trip: null, start: { lat: 1, lon: 2 } });
});

test('a keyboard is up when the page shows much less than its height while something is being typed', () => {
  assert.equal(keyboardInset({ inner: 844, height: 508, typing: true, scale: 1 }), 336);
  assert.equal(keyboardInset({ inner: 844, height: 780, typing: true, scale: 1 }), 0, 'a toolbar');
  assert.equal(keyboardInset({ inner: 844, height: 508, typing: false, scale: 1 }), 0);
  assert.equal(keyboardInset({ inner: 844, height: 422, typing: true, scale: 2 }), 0, 'zoomed in, not typed');
});

test('setting up a run is three steps', () => {
  assert.deepEqual(STEPS, ['stepLocation', 'stepRoute', 'stepPace']);
  assert.ok(STEPS.every(isStep) && !isStep('home'));
});
