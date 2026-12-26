import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, angleBetween } from './10-measure-the-ground.js';
import { candidates, pickTargets, hasArrived, arrivalRadius, MIN_APART_DEGREES, RADII, MAX_RADIUS, COMPATIBLE_CAP } from './30-pick-the-targets.js';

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

// Item 9: every screen shows at least three ways. The search widens step by step until three compatible places are found
// (up to COMPATIBLE_CAP); failing that, until three places of any kind are found (up to MAX_RADIUS).
const sparse = (list) => ({ streets: [], corners: [], places: list });
const kindsOf = { umbrella: ['transit'], moon: ['water'], goose: ['green'] };
const three = [{ id: 'umbrella', livesAt: kindsOf.umbrella }, { id: 'moon', livesAt: kindsOf.moon }, { id: 'goose', livesAt: kindsOf.goose }];

test('the steps widen from 700 m to a cap, and the compatible search stops short of it', () => {
  assert.deepEqual(RADII, [700, 1000, 1400, 2000, 3000]);
  assert.equal(MAX_RADIUS, 3000);
  assert.equal(COMPATIBLE_CAP, 1400);
});

test('three compatible places inside the first radius: nothing widens, the answer is what it always was', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 400, 120), place('green', 'G', 500, 240)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.equal(o.length, 3);
  assert.ok(o.every((x) => x.fit && x.dist <= 700));
});

test('only one compatible place at 700 m: it widens until three compatible ones are found', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 900, 120), place('green', 'G', 1300, 240), place('food', 'Cafe', 200, 60)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.equal(o.length, 3);
  assert.deepEqual(o.map((x) => x.name).sort(), ['G', 'T', 'W']);
  assert.ok(o.every((x) => x.fit));
});

test('no compatible place at the first radius at all: it widens, and finds three compatible ones', () => {
  const d = sparse([place('food', 'Cafe', 200, 0), place('art', 'Gallery', 300, 120), place('books', 'Library', 400, 240), place('transit', 'T', 1000, 30), place('water', 'W', 1100, 150), place('green', 'G', 1200, 270)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.deepEqual(o.map((x) => x.name).sort(), ['G', 'T', 'W']);
});

test('no three compatible places within the compatible cap: three places of any kind, at the first radius that has three', () => {
  const d = sparse([place('food', 'Cafe', 200, 0), place('art', 'Gallery', 300, 120), place('books', 'Library', 400, 240), place('transit', 'T', 2500, 30)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.equal(o.length, 3);
  assert.deepEqual(o.map((x) => x.name).sort(), ['Cafe', 'Gallery', 'Library']);
});

test('nothing compatible and the three places only exist past 1 km: it widens to find them', () => {
  const d = sparse([place('food', 'Cafe', 1500, 0), place('art', 'Gallery', 1800, 120), place('books', 'Library', 2200, 240)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.equal(o.length, 3);
  assert.ok(o.every((x) => !x.fit));
});

test('places crowded into one direction count as one: it widens until three are 60 degrees apart', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 350, 10), place('green', 'G', 400, 20), place('green', 'G2', 1500, 140), place('green', 'G3', 1600, 260)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.equal(o.length, 3);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(angleBetween(o[i].bearing, o[j].bearing) >= MIN_APART_DEGREES);
});

test('past the cap (3 km) nothing more is offered: fewer than three ways show, and none when nothing is within reach', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 3500, 120), place('green', 'G', 4000, 240)]);
  const o = pickTargets(me, d, three, { round: 1 });
  assert.deepEqual(o.map((x) => x.name), ['T']);
  assert.deepEqual(pickTargets(me, sparse([place('green', 'Far', 3500, 0)]), three, { round: 1 }), []);
});

test('with fewer beats waiting than three, only that many ways are offered (a way is a beat)', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 400, 120), place('green', 'G', 500, 240)]);
  assert.equal(pickTargets(me, d, three.slice(0, 2), { round: 1 }).length, 2);
});

test('it widens inside a keep filter too (the time budget of a trip), and the same walk always gives the same ways', () => {
  const d = sparse([place('transit', 'T', 300, 0), place('water', 'W', 900, 120), place('green', 'G', 1300, 240), place('green', 'Barred', 400, 300)]);
  const keep = (c) => c.name !== 'Barred';
  const a = pickTargets(me, d, three, { round: 1, keep });
  assert.deepEqual(a.map((x) => x.name).sort(), ['G', 'T', 'W']);
  assert.deepEqual(a, pickTargets(me, d, three, { round: 1, keep }));
});

// ---- storylets that already wait somewhere ----
test('a storylet that already waits near you keeps its place, and the others are picked around it', () => {
  const pos = { lat: 40.7308, lon: -73.9973 };
  const off = (n, e) => ({ lat: pos.lat + n / 111195, lon: pos.lon + e / 84250 });
  const data = { places: [{ kind: 'food', name: 'Deli', ...off(-40, 70) }, { kind: 'food', name: 'Second deli', ...off(300, 0) }, { kind: 'green', name: 'Park', ...off(0, -300) }, { kind: 'books', name: 'Library', ...off(-300, -20) }], corners: [], streets: [] };
  const held = [{ thing: 'a/1', kind: 'food', name: 'Deli', ...off(-40, 70), fit: true, passed: true }];
  const things = [{ id: 'b/1', livesAt: ['green'] }, { id: 'c/1', livesAt: ['food'] }];
  const ways = pickTargets(pos, data, things, { held });
  assert.equal(ways.length, 3);
  const kept = ways.find((w) => w.thing === 'a/1');
  assert.deepEqual([kept.name, kept.passed, Math.round(kept.dist)], ['Deli', true, 81]);
  assert.equal(ways.find((w) => w.thing === 'c/1').name, 'Second deli', 'nothing else is put at the same place');
  assert.deepEqual(pickTargets(pos, data, [], { held }).map((w) => w.thing), ['a/1'], 'with nothing else to offer it is still there');
  const three = [0, 1, 2].map((i) => ({ thing: `h/${i}`, kind: 'corner', name: `H${i}`, ...off(-80, i * 5), fit: true }));
  assert.equal(pickTargets(pos, data, things, { held: three }).length, 4, 'three of them still leave room for something new');
});
test('a place whose scene has been told is not used again while there are others', () => {
  const pos = { lat: 40.7308, lon: -73.9973 };
  const off = (n, e) => ({ lat: pos.lat + n / 111195, lon: pos.lon + e / 84250 });
  const data = { places: [{ kind: 'food', name: 'Deli', ...off(150, 0) }, { kind: 'food', name: 'Second deli', ...off(300, 0) }], corners: [], streets: [] };
  const things = [{ id: 'c/1', livesAt: ['food'] }];
  assert.equal(pickTargets(pos, data, things, {})[0].name, 'Deli');
  assert.equal(pickTargets(pos, data, things, { avoid: ['Deli'] })[0].name, 'Second deli');
  assert.equal(pickTargets(pos, data, things, { avoid: ['Deli', 'Second deli'] })[0].name, 'Deli', 'with nowhere else, it is');
});
