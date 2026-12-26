import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkButtons, stopOnArrival, lastPlace } from './20-show-the-strip.js';
import { makeWalker } from './10-pretend-a-walker.js';

test('each button of the simulated walk is named for the place it walks to; with fewer places the rest have no name', () => {
  assert.deepEqual(walkButtons([{ name: 'Union Square Park' }, { name: 'Broadway & East 9th Street' }]), ['Union Square Park', 'Broadway & East 9th Street', '', '']);
  assert.deepEqual(walkButtons([]), ['', '', '', '']);
});

test('the walker stops when a place is reached, stays there, and walks on only when told to', () => {
  const walker = makeWalker(), arrive = stopOnArrival(walker);
  walker.away([]); arrive(false);
  assert.ok(walker.walking);
  arrive(true); assert.equal(walker.walking, false);
  arrive(true); arrive(false); assert.equal(walker.walking, false, 'the scene ending does not set it off again');
  arrive(true); walker.away([]); arrive(true);
  assert.ok(walker.walking, 'a button pressed during the scene is not undone');
});

test('with no location from the browser, a simulated walk starts where the last walk ended', () => {
  const save = JSON.stringify({ session: { walk: { path: [{ lat: 1, lon: 2, t: 0 }, { lat: 46.2, lon: -114.1, t: 9 }] } } });
  assert.deepEqual(lastPlace([null, '{bad', save]), { lat: 46.2, lon: -114.1 });
  assert.equal(lastPlace([null, JSON.stringify({ session: null })]), null);
});
