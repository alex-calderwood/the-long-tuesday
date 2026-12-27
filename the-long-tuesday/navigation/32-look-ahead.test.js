import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters } from './10-measure-the-ground.js';
import { sightFinder, turnWindow, looseDirection, aimIsOld, aimNow } from './32-look-ahead.js';

const pos = { lat: 39.1, lon: -94.6 };
const at = (north, east) => ({ lat: pos.lat + north / 110574, lon: pos.lon + east / (111320 * Math.cos((pos.lat * Math.PI) / 180)) });
const place = (kind, name, n, e) => ({ kind, name, ...at(n, e) });
const map = (places, streets = []) => ({ places, corners: [], streets });
const road = (name, points) => ({ name, points: points.map(([n, e]) => { const p = at(n, e); return [p.lat, p.lon]; }) });

// They go north on Main Street, 80 m before Elm Street. Oak Street is 100 m after that.
const main = road('Main Street', [[-200, 0], [30, 0], [130, 0], [400, 0]]), elm = road('Elm Street', [[30, -300], [30, 0], [30, 300]]), oak = road('Oak Street', [[130, -300], [130, 0], [130, 300]]);
const town = [main, elm, oak];
const see = (places, { streets = town, from = at(-50, 0), ...o } = {}) => sightFinder(from, map(places, streets), { course: 0, ...o });

test('a place in sight is one that the next turn leads to', () => {
  const find = see([place('food', 'Ahead', 90, 5), place('food', 'Behind', -130, 60), place('food', 'Far', 40, 200), place('food', 'Right', 40, 70), place('water', 'Left', 30, -75)]);
  assert.deepEqual([find(['food']).name, find(['food']).side, find(['food']).turn.name], ['Right', 'right', 'Elm Street']);
  assert.deepEqual([find(['water']).name, find(['water']).side], ['Left', 'left']);
  assert.ok(Math.abs(distanceMeters(find(['food']).turn, at(30, 0))) < 1, 'the turn is the corner');
  assert.equal(find(['art']), null);
  assert.equal(see([place('food', 'Right', 40, 70)], { course: null })(null), null, 'nobody has a side before they are going somewhere');
});
test('well before the corner, so that there is time to read it, but not too long before, and never past it', () => {
  const cafe = [place('food', 'Cafe', 30, 90)];
  for (const [n, seen] of [[-130, false], [-70, true], [-50, true], [-35, true], [-20, false], [10, false], [60, false]]) assert.equal(!!see(cafe, { from: at(n, 0) })(null), seen, `${n} m`);
  assert.equal(!!see(cafe, { from: at(-140, 0), pace: 3 })(null), true, 'somebody who runs is told earlier');
  assert.equal(!!see(cafe, { from: at(-50, 0), pace: 3 })(null), false);
  for (const pace of [1, 1.4, 2.2, 3, 4]) { const { near, far } = turnWindow(pace); assert.ok(near / pace >= 30 && far > near + 60, `${pace}`); }
});
test('the turn can be a few corners ahead, when its street has a name to go by', () => {
  const cafe = [place('food', 'Cafe', 130, 90)], from = at(-5, 0);
  assert.equal(see(cafe, { from })(null).turn.name, 'Oak Street');
  assert.equal(see(cafe, { from, streets: [main, elm, road('', [[130, -300], [130, 0], [130, 300]])] })(null), null);
  assert.equal(see([place('food', 'Cafe', 30, 90)], { from: at(-50, 0), streets: [main, road('', [[30, -300], [30, 0], [30, 300]])] })(null).side, 'right', 'the next turn needs none');
});
test('with nothing to turn into there is nothing to see: no side street, a side street the other way, a street that ends', () => {
  const cafe = [place('food', 'Cafe', 40, 80)];
  assert.equal(see(cafe, { streets: [main] })(null), null);
  assert.equal(see(cafe, { streets: [main, road('Elm Street', [[30, -300], [30, 0]])] })(null), null);
  assert.equal(see(cafe, { streets: [road('Main Street', [[-200, 0], [30, 0]]), elm] })(null), null, 'nobody can keep going there');
  assert.equal(see(cafe, { from: at(0, 60) })(null), null, 'nor off the street');
});
test('keeping going never comes within reach of it', () => {
  for (let n = 0; n <= 200; n += 10) for (let e = -200; e <= 200; e += 10) { const hit = see([place('food', 'X', n, e)])(null); if (hit) assert.ok(Math.abs(e) >= 34 && hit.side === (e < 0 ? 'left' : 'right'), `${n} ${e}`); }
});
test('the shortest walk first, and nothing more than 160 m from the corner', () => {
  const far = place('food', 'Far', 40, 150), near = place('art', 'Near', 50, 70), gone = place('food', 'Too far', 40, 210);
  assert.equal(see([gone])(null), null);
  assert.equal(see([gone, far])(null).name, 'Far');
  assert.equal(see([far, near])(null).name, 'Near');
});
test('a place on a bend of the road they are on is not picked: keeping going leads to it', () => {
  const bend = road('Maki Drive', [[-200, 0], [40, 0], [70, 60], [80, 160]]), side = road('Elm Road', [[40, 0], [60, -160]]);
  assert.equal(see([place('food', 'Cafe', 75, 80)], { streets: [bend, side] })(null), null);
  const hit = see([], { streets: [bend, side], roads: true })(null);
  assert.deepEqual([hit.name, hit.side, hit.turn.name], ['Elm Road', 'left', 'Elm Road']);
});
test('a place in use is not used twice, nor one next to it, nor one that is not to be used', () => {
  const deli = place('food', 'Deli', 35, 60), places = [deli, place('art', 'Mural', 40, 65), place('food', 'Bakery', 40, -70)];
  assert.equal(see(places, { taken: [deli] })(null).name, 'Bakery');
  assert.equal(see(places, { keep: (c) => c.name !== 'Deli' })(['food']).name, 'Bakery');
});
test('with nothing named around, spots along roads stand in for corners, on the live map only', () => {
  assert.equal(see([])(['corner']), null);
  assert.equal(see([], { roads: true })(['corner']).name, 'Elm Street');
  assert.equal(see([], { roads: true })(['water']), null);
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
