import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkButtons, stopOnArrival } from './20-show-the-strip.js';
import { makeWalker } from './10-pretend-a-walker.js';

test('each button of the simulated walk is named for the place it walks to; with fewer places the rest have no name', () => {
  assert.deepEqual(walkButtons([{ name: 'Union Square Park' }, { name: 'Broadway & East 9th Street' }]), ['Union Square Park', 'Broadway & East 9th Street', '']);
  assert.deepEqual(walkButtons([]), ['', '', '']);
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
