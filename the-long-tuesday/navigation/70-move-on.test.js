import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readingSeconds, newTelling, hear, newMove, watchMove, watchAway, OPENING_METERS, SCENE_METERS } from './70-move-on.js';
import { distanceMeters } from './10-measure-the-ground.js';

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

const ways = [north(300), east(300)];
const walk = (fixes, list = ways) => { let away = null, turned = false; for (const f of fixes) { const r = watchAway(away, f, list); away = r.away; turned ||= r.turnedAway; } return turned; };
const line = (at, n, step) => Array.from({ length: n }, (_, i) => at((i + 1) * step));
const southwest = (m) => east(-m * 0.7, north(-m * 0.7));

test('walking away from every way for about 60 m asks for new ones', () => {
  assert.equal(walk([north(0), ...line(southwest, 4, 12)]), false, '48 m is not enough');
  assert.equal(walk([north(0), ...line(southwest, 8, 12)]), true);
});

test('heading toward one way never asks for new ones', () => {
  assert.equal(walk([north(0), ...line((m) => north(m), 20, 12)]), false);
});

test('standing still with a jittery phone never asks for new ones', () => {
  const jitter = Array.from({ length: 300 }, (_, i) => ({ ...southwest([0, 14, 3, 18, 6, 11][i % 6]), speed: null }));
  assert.equal(walk(jitter), false);
  assert.equal(walk(Array.from({ length: 100 }, (_, i) => ({ ...southwest(i % 2 ? 80 : 0), speed: 0 }))), false);
  assert.ok(distanceMeters(home, southwest(12)) > 8);
});
