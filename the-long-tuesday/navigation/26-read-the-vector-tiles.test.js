import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packTiles, putBackTheCorners, readBlock, thinTile, tilesOver } from './26-read-the-vector-tiles.js';

// Writes a small vector tile, so that the reader is tested on the real format.
const int = (n) => { const out = []; do { out.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return out; };
const bytes = (field, b) => [...int(field * 8 + 2), ...int(b.length), ...b], text = (field, s) => bytes(field, [...new TextEncoder().encode(s)]);
const zig = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
function layer(name, features) {
  const keys = [], values = [], at = (list, v) => { if (!list.includes(v)) list.push(v); return list.indexOf(v); };
  const made = features.map(({ type, tags, points }) => {
    const t = Object.entries(tags).flatMap(([k, v]) => [at(keys, k), at(values, v)]);
    let [x, y] = [0, 0];
    const go = points.map(([a, b]) => { const s = [zig(a - x), zig(b - y)]; [x, y] = [a, b]; return s; });
    const g = [1 * 8 + 1, ...go[0], ...(go.length > 1 ? [(go.length - 1) * 8 + 2, ...go.slice(1).flat()] : [])];
    return bytes(2, [...bytes(2, t.flatMap(int)), ...int(3 * 8), ...int(type), ...bytes(4, g.flatMap(int))]);
  });
  return bytes(3, [...int(15 * 8), 2, ...text(1, name), ...made.flat(), ...keys.flatMap((k) => text(3, k)), ...values.flatMap((v) => bytes(4, typeof v === 'number' ? [...int(4 * 8), ...int(v)] : text(1, v))), ...int(5 * 8), ...int(4096)]);
}
const tile = (...layers) => new Uint8Array(layers.flat());
const road = (name, points, more = {}) => ({ type: 2, tags: { name, class: 'minor', ...more }, points });
const at = { x: 2620, y: 6332 };
const read = (b) => readBlock(packTiles([{ ...at, bytes: b }]).buffer).elements;

test('streets, trails and places come out as OpenStreetMap things; motorways and what has no name do not', () => {
  const got = read(tile(layer('transportation_name', [road('Oak Street', [[100, 100], [900, 100]]), road('Creek Trail', [[0, 900], [900, 900]], { class: 'path', subclass: 'footway' }), road('I 5', [[0, 5], [9, 5]], { class: 'motorway' })]),
    layer('poi', [{ type: 1, tags: { name: 'A Cafe', class: 'cafe', subclass: 'cafe' }, points: [[500, 500]] }, { type: 1, tags: { class: 'cafe', subclass: 'cafe' }, points: [[5, 5]] }, { type: 1, tags: { name: 'Shoes', class: 'shop', subclass: 'shoes' }, points: [[600, 500]] }])));
  assert.deepEqual(got.map((e) => [e.tags.name, e.tags.highway || e.tags.amenity || e.tags.shop]), [['A Cafe', 'cafe'], ['Shoes', 'shoes'], ['Oak Street', 'residential'], ['Creek Trail', 'footway']]);
});
test('a point in a tile lands where it is on the earth', () => {
  const [{ lat, lon }] = read(tile(layer('poi', [{ type: 1, tags: { name: 'A', class: 'cafe', subclass: 'cafe' }, points: [[2048, 2048]] }])));
  assert.ok(Math.abs(lon - ((2620.5 / 16384) * 360 - 180)) < 1e-9 && Math.abs(lat - 37.77940) < 1e-5, `${lat}, ${lon}`);
  assert.ok(tilesOver([37.75, -122.45, 37.8, -122.4]).some((t) => t.x === at.x && t.y === at.y));
});
test('streets that cross, or end on one another, share a point again; one on a bridge does not', () => {
  const l = (name, points, level = 0) => ({ name, points, level });
  const [oak, elm, end, bridge] = putBackTheCorners([l('Oak', [[0, 100], [1000, 100]]), l('Elm', [[300, 0], [300, 400]]), l('End', [[600, 102], [600, 400]]), l('Bridge', [[800, 0], [800, 400]], 1)]);
  assert.deepEqual(oak.points, [[0, 100], [300, 100], [600, 102], [1000, 100]]);
  assert.ok(elm.points.some((p) => p.join() === '300,100') && end.points.some((p) => p.join() === '600,102'));
  assert.equal(bridge.points.length, 2);
});
test('a street is cut at the edge of its tile, so the next tile does not have it twice', () => {
  const [oak] = read(tile(layer('transportation_name', [road('Oak Street', [[-64, 100], [500, 100], [4160, 100]])])));
  const west = (2620 / 16384) * 360 - 180, east = (2621 / 16384) * 360 - 180;
  assert.ok(Math.abs(oak.geometry[0].lon - west) < 1e-9 && Math.abs(oak.geometry.at(-1).lon - east) < 1e-9);
});
test('only the layers the game reads are sent on, as they came', () => {
  const roads = layer('transportation_name', [road('Oak Street', [[0, 0], [9, 9]])]);
  assert.deepEqual([...thinTile(tile(layer('building', [road('x', [[0, 0], [9, 9]])]), roads, layer('water', [])))], roads);
});
