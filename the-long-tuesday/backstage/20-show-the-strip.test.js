import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkButtons, stopOnArrival, lastPlace, inUse, sayDoing } from './20-show-the-strip.js';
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

test('the strip says what the walker is doing and how fast, and which button is in use', () => {
  const ways = [{ name: 'Joe', lat: 40.732, lon: -74 }, { name: 'Elm Park', lat: 40.735, lon: -74 }];
  const w = makeWalker({ lat: 40.73, lon: -74 });
  assert.deepEqual([inUse(w.doing, ways), sayDoing(w.doing, 15)], ['stand', ['Standing still', '']]);
  w.setSpeed(3.5); w.toward(1, ways);
  assert.deepEqual([inUse(w.doing, ways), sayDoing(w.doing, 15)], ['1', ['Going to Elm Park', 'Run, 3.5 m/s, 15x time']]);
  assert.equal(inUse(w.doing, [ways[1], ways[0]]), '0', 'the same place, wherever its button is now');
  w.away(ways); assert.deepEqual([inUse(w.doing, ways), sayDoing(w.doing, 1)], ['away', ['Going away from every place', 'Run, 3.5 m/s']]);
  w.toward(0, ways); w.tick(1000); assert.equal(inUse(w.doing, ways), 'stand', 'it stands when it gets there');
});
