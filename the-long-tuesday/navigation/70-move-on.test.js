import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readingSeconds, newTelling, hear, newMove, watchMove, OPENING_METERS, SCENE_METERS } from './70-move-on.js';

const home = { lat: 40.7308, lon: -73.9973 };
const north = (m, from = home) => ({ lat: from.lat + m / 111195, lon: from.lon, accuracy: 8, speed: 1.4 });
const east = (m, from = home) => ({ lat: from.lat, lon: from.lon + m / (111195 * Math.cos((from.lat * Math.PI) / 180)), accuracy: 8, speed: 1.4 });
const feed = (fixes, meters, start = newMove()) => { let move = start, moved = false; for (const f of fixes) { const r = watchMove(move, f, meters); move = r.move; moved ||= r.moved; } return moved; };

test('the reading time comes from the word count', () => {
  assert.equal(readingSeconds('one two'), 4);
  assert.equal(readingSeconds('word '.repeat(50)), 20);
});

test('with the voice off the telling is over after the reading time, not before', () => {
  const t = newTelling('word '.repeat(50), 0);
  assert.equal(hear(t, { voice: false, speaking: false, now: 19000 }).overAt, null);
  assert.equal(hear(t, { voice: false, speaking: false, now: 20000 }).overAt, 20000);
});

test('with the voice on the telling lasts as long as the voice, however long past the reading time', () => {
  let t = newTelling('word '.repeat(50), 0);
  t = hear(t, { voice: true, speaking: true, now: 1000 });
  t = hear(t, { voice: true, speaking: true, now: 45000 });
  assert.equal(t.overAt, null);
  assert.equal(hear(t, { voice: true, speaking: false, now: 46000 }).overAt, 46000);
});

test('a voice that never starts falls back to the reading time, and one that never stops is given up on', () => {
  const t = newTelling('word '.repeat(50), 0);
  assert.equal(hear(t, { voice: true, speaking: false, now: 2000 }).overAt, null);
  assert.equal(hear(t, { voice: true, speaking: false, now: 21000 }).overAt, 21000);
  const stuck = hear(t, { voice: true, speaking: true, now: 1000 });
  assert.equal(hear(stuck, { voice: true, speaking: true, now: 100000 }).overAt, 100000);
});

test('the opening moves on once you have walked about 15 m', () => {
  assert.equal(feed([north(0), north(8), north(12)], OPENING_METERS), false);
  assert.equal(feed([north(0), north(18), north(22)], OPENING_METERS), true);
});

test('one stray reading, or a poor one, does not move on', () => {
  assert.equal(feed([north(0), north(40), north(1), north(2)], OPENING_METERS), false);
  assert.equal(feed([north(0), { ...north(80), accuracy: 120 }, { ...north(90), accuracy: 120 }], OPENING_METERS), false);
});

test('a scene moves on 25 m past the closest you came to the place', () => {
  const place = north(100);
  const arrived = north(72);
  const at = () => newMove({ place, at: arrived });
  assert.equal(feed([north(80), north(100), north(120)], SCENE_METERS, at()), false, 'walking through to the place and a little past');
  assert.equal(feed([north(90), north(100), north(127), north(130)], SCENE_METERS, at()), true);
  assert.equal(feed([north(60), north(40), north(36)], SCENE_METERS, at()), true, 'or back the way you came');
});
