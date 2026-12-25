import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tileKey, neighborKeys, decodeTile, mergeTiles, whereAmI, tileUrl } from './20-read-the-tiles.js';

const tilesDir = fileURLToPath(new URL('../60-map-the-city/tiles/', import.meta.url));
const loadReal = (lat, lon) => mergeTiles(neighborKeys(lat, lon).map((k) => { try { return decodeTile(JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'))); } catch { return { streets: [], corners: [], places: [] }; } }));

test('tile keys: south-west corner in hundredths of a degree, west is negative', () => {
  assert.equal(tileKey(40.7308, -73.9973), '4073_-7400');
  assert.equal(tileKey(40.73, -74), '4073_-7400');
  assert.equal(tileKey(40.7299, -73.9899), '4072_-7399');
  assert.equal(tileKey(40.7299, -73.9901), '4072_-7400');
  assert.equal(tileUrl('4073_-7400'), './map/4073_-7400.json');
});

test('the nine tiles around you, yours in the middle', () => {
  const k = neighborKeys(40.7308, -73.9973);
  assert.equal(k.length, 9);
  assert.equal(k[4], '4073_-7400');
  assert.ok(k.includes('4072_-7401') && k.includes('4074_-7399'));
});

test('a tile decodes to real latitudes and longitudes', () => {
  const d = decodeTile({ k: '4073_-7400', s: [['A Street', [500, 500, 100, 0]]], c: [[550, 500, 'A Street', 'B Street']], p: [[550, 550, 'food', 'Nook']] });
  assert.deepEqual(d.streets[0].points.map((p) => p.map((v) => +v.toFixed(5))), [[40.735, -73.995], [40.735, -73.994]]);
  assert.deepEqual(d.corners[0].names, ['A Street', 'B Street']);
  assert.equal(+d.places[0].lat.toFixed(5), 40.7355);
  assert.equal(+d.places[0].lon.toFixed(5), -73.9945);
});

test('where you are: a street name, a corner, a place, or nothing', () => {
  const data = mergeTiles([decodeTile({ k: '4073_-7400', s: [['A Street', [500, 500, 400, 0]], ['B Street', [700, 300, 0, 400]]], c: [[700, 500, 'A Street', 'B Street']], p: [[100, 100, 'green', 'Tiny Park']] })]);
  const at = (x, y) => ({ lat: 40.73 + y / 1e5, lon: -74 + x / 1e5 });
  assert.deepEqual(whereAmI(at(560, 505), data), { label: 'A Street', kind: 'street', street: 'A Street' });
  assert.equal(whereAmI(at(702, 502), data).label, 'A Street & B Street');
  assert.equal(whereAmI(at(702, 502), data).kind, 'corner');
  assert.deepEqual(whereAmI(at(100, 100), data), { label: 'Tiny Park', kind: 'place', street: null });
  assert.equal(whereAmI(at(900, 900), data).label, null);
});

test('real map: Washington Square North is a street you can stand on, and Union Square is a place to go', () => {
  const data = loadReal(40.7308, -73.9973);
  const w = whereAmI({ lat: 40.7314, lon: -73.9971 }, data);
  assert.ok(w.label && /Washington Square|5th Avenue|Waverly|University|MacDougal/.test(w.label), JSON.stringify(w));
  assert.ok(data.places.some((p) => /Union Square/.test(p.name)));
  assert.ok(data.streets.length > 100);
});
