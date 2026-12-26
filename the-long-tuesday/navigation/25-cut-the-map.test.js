import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK, blockOf, cutBlock } from './25-cut-the-map.js';
import { boxOf } from '../functions/api/area.js';
import { CELL } from './20-read-the-tiles.js';

const g = (...p) => p.map(([lat, lon]) => ({ lat, lon }));
const ring = (lat, lon, d) => g([lat, lon], [lat, lon + d], [lat + d, lon + d], [lat + d, lon], [lat, lon]);

test('a tile belongs to one block, west and south of zero too, and the server draws the same box', () => {
  for (const [y, x] of [[4190, -8765], [-3387, 15120], [0, 0], [-1, -1]]) {
    const [s, w, n, e] = boxOf(blockOf(`${y}_${x}`));
    assert.ok(y * CELL >= s - 1e-9 && (y + 1) * CELL <= n + 1e-9 && x * CELL >= w - 1e-9 && (x + 1) * CELL <= e + 1e-9, `${y}_${x}`);
  }
  assert.equal(blockOf(`${BLOCK}_${-BLOCK}`), '1_-1');
});

test('a block keeps its own tiles only, and stands an area where you can walk to it', () => {
  const elements = [
    { type: 'way', tags: { highway: 'residential', name: 'Long Road' }, geometry: g([41.92, -87.63], [41.92, -87.5]) },
    { type: 'way', tags: { highway: 'motorway', name: 'Fast Road' }, geometry: g([41.92, -87.63], [41.93, -87.63]) },
    { type: 'way', tags: { leisure: 'park', name: 'Ring Park' }, geometry: ring(41.92, -87.63, 0.004) },
    { type: 'relation', tags: { leisure: 'park', name: 'Pieces Park' }, members: [{ type: 'way', role: 'outer', geometry: g([41.93, -87.64], [41.931, -87.64], [41.931, -87.641]) }, { type: 'way', role: 'outer', geometry: g([41.931, -87.641], [41.93, -87.64]) }] },
    { type: 'relation', tags: { leisure: 'park', name: 'Empty Park' }, members: [] },
    { type: 'node', tags: { amenity: 'cafe' }, lat: 41.92, lon: -87.63 },
  ];
  const tiles = cutBlock({ elements }, blockOf('4192_-8763'));
  assert.ok([...tiles.keys()].every((k) => blockOf(k) === blockOf('4192_-8763')));
  const all = [...tiles.values()];
  assert.deepEqual([...new Set(all.flatMap((t) => t.streets.map((s) => s.name)))], ['Long Road']);
  const places = all.flatMap((t) => t.places);
  assert.deepEqual(places.map((p) => p.name).sort(), ['Pieces Park', 'Ring Park']);
  const p = places.find((x) => x.name === 'Ring Park');
  assert.ok(Math.abs(p.lat - 41.922) < 1e-4 && Math.abs(p.lon + 87.628) < 1e-4);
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
