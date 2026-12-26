import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placesNearby, MOST_PLACES, ENOUGH_PLACES } from './35-list-the-places.js';
import { pickTargets, spotsAlongRoads, MIN_APART_DEGREES } from './30-pick-the-targets.js';
import { cutBlock } from './25-cut-the-map.js';
import { angleBetween, distanceMeters } from './10-measure-the-ground.js';

const pos = { lat: 39.1, lon: -94.6 };
const at = (north, east) => ({ lat: pos.lat + north / 110574, lon: pos.lon + east / (111320 * Math.cos((pos.lat * Math.PI) / 180)) });
const road = (name, points, mark) => ({ name, points: points.map(([n, e]) => { const p = at(n, e); return [p.lat, p.lon]; }), ...(mark ? { mark } : {}) });
const none = { streets: [], corners: [], places: [] };
// A grid town: a street every `gap` meters each way, a corner where they cross, and `shops` named places.
const town = (gap, half, shops) => {
  const lines = []; for (let x = -half; x <= half; x += gap) lines.push(x);
  return {
    streets: lines.flatMap((x) => [road(`${x} Avenue`, [[-half, x], [half, x]]), road(`${x} Street`, [[x, -half], [x, half]])]),
    corners: lines.flatMap((a) => lines.map((b) => ({ ...at(a, b), names: [`${b} Avenue`, `${a} Street`] }))),
    places: Array.from({ length: shops }, (_, i) => ({ ...at(((i * 677) % (2 * half)) - half, ((i * 1187) % (2 * half)) - half), kind: 'food', name: `Shop ${i}` })),
  };
};

test('a city, a town and a crossroads each give a few hundred places, and never more than the most', () => {
  for (const [name, data] of [['city', town(120, 3000, 2000)], ['town', town(250, 1800, 60)], ['crossroads', town(1500, 3000, 2)]]) {
    const n = placesNearby(pos, data, { roads: true }).length;
    assert.ok(n >= 60 && n <= MOST_PLACES, `${name}: ${n}`);
    if (name !== 'crossroads') assert.ok(n >= ENOUGH_PLACES, `${name}: ${n}`);
  }
});
test('where there are thousands of shops, corners still get a part; nearest first', () => {
  const list = placesNearby(pos, town(120, 3000, 2000));
  assert.ok(list.some((p) => p.kind === 'corner') && list.some((p) => p.kind === 'food'));
  assert.deepEqual(list.map((p) => p.dist), list.map((p) => p.dist).sort((a, b) => a - b));
});
test('one place mapped twice is listed once; two of the same name far apart are two', () => {
  const p = (n, e) => ({ ...at(n, e), kind: 'transit', name: 'Main Street' });
  assert.equal(placesNearby(pos, { ...none, places: [p(300, 0), p(340, 0), p(1300, 0)] }).length, 2);
});
test('spots along roads are only used on live map, and never along a main or private road', () => {
  const data = { ...none, streets: [road('Quiet Road', [[-3000, 50], [3000, 50]]), road('Highway 9', [[50, -3000], [50, 3000]], 'busy'), road('Creek Trail', [[-3000, 900], [3000, 900]], 'trail')] };
  assert.equal(placesNearby(pos, data).length, 0);
  const spots = placesNearby(pos, data, { roads: true });
  assert.ok(spots.length >= 20);
  assert.deepEqual([...new Set(spots.map((s) => s.name))].sort(), ['Creek Trail', 'Quiet Road']);
  assert.deepEqual([...new Set(spots.map((s) => s.label))].sort(), ['Road', 'Trail']);
  for (const a of spots) for (const b of spots) assert.ok(a === b || distanceMeters(a, b) >= 249);
});
test('an empty map gives an empty list', () => { assert.deepEqual(placesNearby(pos, none, { roads: true }), []); });

const beats = [{ id: 'a', livesAt: ['green'] }, { id: 'b', livesAt: ['food'] }, { id: 'c', livesAt: ['corner'] }];
test('with too few places, the ways are filled up with spots along roads, in different directions', () => {
  const data = { streets: [road('Quiet Road', [[-3000, 0], [3000, 0]]), road('Side Lane', [[0, 0], [0, 2500]])], corners: [], places: [{ ...at(0, -600), kind: 'green', name: 'The Park' }] };
  assert.equal(pickTargets(pos, data, beats).length, 1, 'not unless asked');
  const ways = pickTargets(pos, data, beats, { roads: true });
  assert.equal(ways.length, 3);
  assert.ok(ways.some((w) => w.name === 'The Park'), 'a real place comes first');
  assert.equal(new Set(ways.map((w) => w.thing)).size, 3);
  for (const a of ways) for (const b of ways) assert.ok(a === b || angleBetween(a.bearing, b.bearing) >= MIN_APART_DEGREES);
  assert.ok(spotsAlongRoads(pos, data).every((s) => s.dist >= 400));
});

// ---- what a live block of map holds ----
const node = (tags, i = 0) => ({ type: 'node', lat: 39.11 + i / 1000, lon: -94.61, tags });
const block = (elements) => [...cutBlock({ elements }, '782_-1893').values()];
test('anything with a name that somebody could walk to is a place, called what it is', () => {
  const list = [[{ shop: 'hardware' }, 'food', 'Shop'], [{ amenity: 'school' }, 'civic', 'School'], [{ amenity: 'fast_food' }, 'food', 'Fast food'], [{ amenity: 'fuel' }, 'food', 'Gas station'], [{ highway: 'bus_stop' }, 'transit', 'Bus stop'], [{ highway: 'trailhead' }, 'green', 'Trailhead'], [{ tourism: 'viewpoint' }, 'green', 'Viewpoint'], [{ historic: 'monument' }, 'art', 'Historic site'], [{ landuse: 'cemetery' }, 'faith', 'Cemetery'], [{ leisure: 'park' }, 'green', undefined]];
  const places = block(list.map(([tags], i) => node({ ...tags, name: `Place ${i}` }, i / 2))).flatMap((t) => t.places);
  list.forEach(([, kind, label], i) => { const p = places.find((x) => x.name === `Place ${i}`); assert.ok(p, `Place ${i}`); assert.deepEqual([p.kind, p.label], [kind, label], `Place ${i}`); });
});
test('private places, unnamed ones and kinds nobody walks to are left out', () => {
  assert.equal(block([node({ shop: 'hardware' }), node({ tourism: 'viewpoint', name: 'Mine', access: 'private' }), node({ power: 'tower', name: 'T1' })]).flatMap((t) => t.places).length, 0);
});
test('an area sent as its middle is a place there', () => {
  const [p] = block([{ type: 'way', center: { lat: 39.12, lon: -94.62 }, tags: { shop: 'mall', name: 'The Mall' } }]).flatMap((t) => t.places);
  assert.ok(Math.abs(p.lat - 39.12) < 1e-4 && Math.abs(p.lon + 94.62) < 1e-4);
});
test('trails are on the map as trails; main roads and private roads are marked, private trails left out', () => {
  const way = (tags) => ({ type: 'way', tags, geometry: [{ lat: 39.11, lon: -94.61 }, { lat: 39.115, lon: -94.615 }] });
  const streets = block([way({ highway: 'path', name: 'Creek Trail' }), way({ highway: 'primary', name: 'Highway 9' }), way({ highway: 'residential', name: 'Gated Way', access: 'private' }), way({ highway: 'residential', name: 'Elm Street' }), way({ highway: 'track', name: 'Ranch Track', access: 'private' })]).flatMap((t) => t.streets);
  assert.deepEqual(Object.fromEntries(streets.map((s) => [s.name, s.mark])), { 'Creek Trail': 'trail', 'Highway 9': 'busy', 'Gated Way': 'busy', 'Elm Street': undefined });
});
