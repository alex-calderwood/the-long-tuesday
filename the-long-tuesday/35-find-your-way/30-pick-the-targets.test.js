import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, angleBetween } from './10-measure-the-ground.js';
import { candidates, pickTargets, hasArrived, arrivalRadius, MIN_APART_DEGREES } from './30-pick-the-targets.js';

const me = { lat: 40.73, lon: -74 };
// a place `m` meters from me toward `deg` (0 north, 90 east)
const at = (m, deg) => ({ lat: me.lat + (m * Math.cos((deg * Math.PI) / 180)) / 110574, lon: me.lon + (m * Math.sin((deg * Math.PI) / 180)) / (111320 * Math.cos((me.lat * Math.PI) / 180)) });
const place = (kind, name, m, deg) => ({ kind, name, ...at(m, deg) });
const data = {
  streets: [],
  corners: [{ names: ['A St', 'B St'], ...at(150, 200) }],
  places: [place('green', 'Park One', 300, 0), place('green', 'Park Two', 250, 20), place('water', 'Pond', 400, 120), place('transit', 'Station', 350, 240), place('food', 'Cafe', 200, 300), place('faith', 'Chapel', 50, 90), place('civic', 'Far Hall', 5000, 45)],
};
const things = [
  { id: 'umbrella', livesAt: ['transit', 'books'] },
  { id: 'moon', livesAt: ['water', 'green'] },
  { id: 'goose', livesAt: ['green', 'water'] },
  { id: 'tomorrow', livesAt: ['food'] },
];

test('candidates are between 100 m and 700 m away and carry their bearing and distance', () => {
  const c = candidates(me, data);
  assert.ok(c.every((x) => x.dist >= 100 && x.dist <= 700));
  assert.ok(!c.some((x) => x.name === 'Chapel' || x.name === 'Far Hall'));
  assert.ok(c.some((x) => x.kind === 'corner' && x.name === 'A St & B St'));
  assert.deepEqual(c.map((x) => x.dist), [...c.map((x) => x.dist)].sort((a, b) => a - b));
});

test('three options, each in its own direction, each with a different thing', () => {
  const o = pickTargets(me, data, things, { round: 1 });
  assert.equal(o.length, 3);
  assert.equal(new Set(o.map((x) => x.thing)).size, 3);
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) assert.ok(angleBetween(o[i].bearing, o[j].bearing) >= MIN_APART_DEGREES);
  assert.deepEqual(o.map((x) => x.bearing), [...o.map((x) => x.bearing)].sort((a, b) => a - b));
});

test('a thing waits at the kind of place it lives at, when there is one in that direction', () => {
  const o = pickTargets(me, data, things, { round: 1 });
  const by = Object.fromEntries(o.map((x) => [x.thing, x]));
  assert.equal(by.umbrella.name, 'Station');
  assert.equal(by.umbrella.fit, true);
  assert.equal(by.moon.kind === 'green' || by.moon.kind === 'water', true);
});

test('the same walk always offers the same places; the next round rotates which things are offered', () => {
  assert.deepEqual(pickTargets(me, data, things, { round: 1 }), pickTargets(me, data, things, { round: 1 }));
  const r1 = pickTargets(me, data, things, { round: 1 }).map((x) => x.thing);
  const r2 = pickTargets(me, data, things, { round: 2 }).map((x) => x.thing);
  assert.notDeepEqual([...r1].sort(), [...r2].sort());
});

test('with nothing around, there are no options; with one place, one option; with only far places it looks farther', () => {
  assert.deepEqual(pickTargets(me, { streets: [], corners: [], places: [] }, things), []);
  assert.equal(pickTargets(me, { streets: [], corners: [], places: [place('green', 'Lone Park', 300, 10)] }, things).length, 1);
  assert.equal(pickTargets(me, { streets: [], corners: [], places: [place('green', 'Lone Park', 900, 10)] }, things).length, 1);
  assert.deepEqual(pickTargets(me, data, []), []);
});

test('you arrive inside 30 m, or inside your phone\'s own doubt up to 50 m', () => {
  const o = place('green', 'P', 40, 0);
  assert.equal(hasArrived(me, o, 5), false);
  assert.equal(hasArrived(me, o, 45), true);
  assert.equal(hasArrived(me, place('green', 'P', 25, 0), 5), true);
  assert.equal(arrivalRadius(500), 50);
  assert.equal(arrivalRadius(undefined), 30);
});
