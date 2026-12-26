import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeFinder, looseDirection, aimIsOld, aimNow } from './32-look-ahead.js';

const pos = { lat: 39.1, lon: -94.6 };
const at = (north, east) => ({ lat: pos.lat + north / 110574, lon: pos.lon + east / (111320 * Math.cos((pos.lat * Math.PI) / 180)) });
const place = (kind, name, n, e) => ({ kind, name, ...at(n, e) });
const map = (places, streets = []) => ({ places, corners: [], streets });
const road = (name, points) => ({ name, points: points.map(([n, e]) => { const p = at(n, e); return [p.lat, p.lon]; }) });

test('a place ahead comes before a nearer one behind, and one behind before none', () => {
  const data = map([place('food', 'Behind', -100, 0), place('food', 'Ahead', 300, 0)]);
  assert.equal(placeFinder(pos, data, { toward: 0 })(['food'], 500).name, 'Ahead');
  assert.equal(placeFinder(pos, data, { toward: 0 })(['food'], 200).name, 'Behind');
  assert.equal(placeFinder(pos, data, {})(['food'], 500).name, 'Behind');
  assert.equal(placeFinder(pos, data, {})(['water'], 500), null);
});
test('a place in use is not used twice, nor one next to it, nor one that would make you late', () => {
  const data = map([place('food', 'Deli', 200, 0), place('art', 'Mural', 220, 10), place('food', 'Bakery', 400, 0)]);
  assert.equal(placeFinder(pos, data, { taken: [place('food', 'Deli', 200, 0)] })(null, 500).name, 'Bakery');
  assert.equal(placeFinder(pos, data, { keep: (c) => c.name !== 'Deli' })(['food'], 500).name, 'Bakery');
});
test('with nothing named around, spots along roads stand in for corners, on the live map only', () => {
  const data = map([], [road('Quiet Road', [[-2000, 0], [2000, 0]])]);
  assert.equal(placeFinder(pos, data, {})(['corner'], 1000), null);
  assert.equal(placeFinder(pos, data, { roads: true })(['corner'], 1000).name, 'Quiet Road');
  assert.equal(placeFinder(pos, data, { roads: true })(['water'], 1000), null);
});
test('a loose direction is the side with the most kinds of place, named for a landmark there', () => {
  const data = map([place('food', 'Cafe', 0, 500), place('water', 'Elm Pond', 50, 700), place('green', 'West Park', 0, -500)]);
  const d = looseDirection(pos, data);
  assert.deepEqual([d.name, d.word], ['Elm Pond', 'east']);
  assert.equal(looseDirection(pos, data, { going: 270 }).name, 'West Park', 'it keeps to the way you are running');
  assert.equal(looseDirection(pos, map([])), null);
  assert.equal(looseDirection(pos, map([], [road('Quiet Road', [[0, 100], [0, 2000]])]), { roads: true }).name, 'Quiet Road');
});
test('it is pointed at from where you are, and is old once reached or left', () => {
  const d = looseDirection(pos, map([place('water', 'Elm Pond', 0, 700)]));
  assert.equal(aimIsOld(d, pos), false);
  assert.equal(aimIsOld(d, at(0, 620)), true);
  assert.equal(aimIsOld(d, at(0, -300)), true);
  assert.equal(aimNow(d, at(600, 700)).word, 'south');
});
