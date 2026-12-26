import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { placeKind, streetName, simplify, clipToCells, anchorOf, placeFrom, cutTiles, encodeTile, cellKey } from '../navigation/25-cut-the-map.js';
import { CELL } from '../navigation/20-read-the-tiles.js';
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';

const line = (name, coordinates, highway = 'residential') => ({ type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: { name, highway } });
const pt = (props, coordinates = [-73.99, 40.73]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates }, properties: props });

test('places become kinds, but only when they have a name', () => {
  assert.equal(placeKind({ name: 'A', leisure: 'park' }), 'green');
  assert.equal(placeKind({ name: 'A', railway: 'station' }), 'transit');
  assert.equal(placeKind({ name: 'A', amenity: 'library' }), 'books');
  assert.equal(placeKind({ name: 'A', tourism: 'artwork' }), 'art');
  assert.equal(placeKind({ name: 'A', amenity: 'place_of_worship' }), 'faith');
  assert.equal(placeKind({ name: 'A', amenity: 'cafe' }), 'food');
  assert.equal(placeKind({ name: 'A', amenity: 'courthouse' }), 'civic');
  assert.equal(placeKind({ name: 'A', place: 'square' }), 'square');
  assert.equal(placeKind({ name: 'A', natural: 'water' }), 'water');
  assert.equal(placeKind({ leisure: 'park' }), null);
  assert.equal(placeKind({ name: 'A', highway: 'traffic_signals' }), null);
});

test('every kind a place can have is a kind a thing can live at', () => {
  for (const p of [{ leisure: 'park' }, { railway: 'station' }, { amenity: 'library' }, { tourism: 'museum' }, { amenity: 'place_of_worship' }, { amenity: 'cafe' }, { amenity: 'townhall' }, { place: 'square' }, { man_made: 'pier' }]) {
    assert.ok(PLACE_KINDS.includes(placeKind({ name: 'x', ...p })), JSON.stringify(p));
  }
});

test('only named roads that people walk or drive are streets', () => {
  assert.equal(streetName({ name: 'Broadway', highway: 'primary' }), 'Broadway');
  assert.equal(streetName({ name: 'Alley', highway: 'service' }), null);
  assert.equal(streetName({ highway: 'residential' }), null);
});

test('simplify drops points on a straight line but keeps corners and bends', () => {
  const straight = [[-74, 40.7], [-73.9999, 40.7], [-73.9998, 40.7], [-73.9997, 40.7]];
  assert.equal(simplify(straight, 2).length, 2);
  const bend = [[-74, 40.7], [-73.999, 40.7], [-73.999, 40.701]];
  assert.equal(simplify(bend, 2).length, 3);
  assert.equal(simplify(straight, 2, new Set(['-73.9999,40.7'])).length, 3);
});

test('a line that crosses a cell boundary is cut there, so each piece sits in one cell', () => {
  const pieces = clipToCells([[-73.995, 40.735], [-73.985, 40.735]]); // crosses lon -73.99
  assert.equal(pieces.length, 2);
  assert.deepEqual(pieces.map((p) => p.key), [cellKey(40.735, -73.995), cellKey(40.735, -73.985)]);
  assert.ok(Math.abs(pieces[0].points.at(-1)[0] - -73.99) < 1e-9);
  assert.deepEqual(pieces[0].points.at(-1), pieces[1].points[0]);
});

test('a long straight street with no points inside a cell still appears in that cell', () => {
  const pieces = clipToCells([[-73.995, 40.7], [-73.965, 40.7]]);
  assert.equal(pieces.length, 4);
});

test('an area becomes a point you can reach: its middle, or its edge if the middle is outside', () => {
  const square = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
  assert.deepEqual(anchorOf(square), [1, 1]);
  const ell = [[0, 0], [10, 0], [10, 1], [1, 1], [1, 10], [0, 10], [0, 0]];
  assert.deepEqual(anchorOf(ell), ell[0]);
});

test('a big river is not a place to go, a pond is', () => {
  const poly = (w) => ({ type: 'Feature', properties: { name: 'W', natural: 'water' }, geometry: { type: 'Polygon', coordinates: [[[-74, 40.7], [-74 + w, 40.7], [-74 + w, 40.7 + w], [-74, 40.7 + w], [-74, 40.7]]] } });
  assert.equal(placeFrom(poly(0.05)), null);
  assert.equal(placeFrom(poly(0.001)).kind, 'water');
});

test('where two differently named streets share a point there is one corner, with both names', () => {
  const x = [-73.99, 40.735];
  const tiles = cutTiles([
    line('Broadway', [[-73.991, 40.735], x, [-73.989, 40.735]]),
    line('East 14th Street', [[-73.99, 40.736], x, [-73.99, 40.734]]),
    line('East 14th Street', [[-73.99, 40.734], [-73.99, 40.733]]),
  ], [pt({ name: 'Union Square', leisure: 'park' }, [-73.9905, 40.7355])]);
  const all = [...tiles.values()];
  const corners = all.flatMap((t) => t.c);
  assert.equal(corners.length, 1);
  assert.deepEqual(corners[0].names, ['Broadway', 'East 14th Street']);
  assert.equal(all.flatMap((t) => t.p).length, 1);
});

test('the tile the phone reads holds whole numbers from the tile corner', () => {
  const tiles = cutTiles([line('A Street', [[-73.9950, 40.7350], [-73.9940, 40.7350]])], [pt({ name: 'Nook', amenity: 'cafe' }, [-73.9945, 40.7355])]);
  const [[key, t]] = [...tiles];
  const e = encodeTile(key, t);
  assert.equal(e.k, '4073_-7400');
  assert.deepEqual(e.s[0], ['A Street', [500, 500, 100, 0]]);
  assert.deepEqual(e.p[0], [550, 550, 'food', 'Nook']);
});

test('the real tiles: small, named, in a known grid, with real Washington Square', () => {
  const dir = fileURLToPath(new URL('./tiles', import.meta.url));
  const idx = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  assert.equal(idx.cell, CELL);
  assert.ok(idx.tiles.length > 800);
  const total = readdirSync(dir).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
  assert.ok(total < 12e6, `tiles weigh ${total} bytes`);
  for (const f of readdirSync(dir).filter((x) => x !== 'index.json').slice(0, 50)) assert.ok(statSync(join(dir, f)).size < 120e3, f);
  const t = JSON.parse(readFileSync(join(dir, '4073_-7400.json'), 'utf8'));
  assert.ok(t.s.some((s) => /Waverly|Washington|Fifth|5th/.test(s[0])));
  assert.ok(t.p.some((p) => p[2] === 'transit'));
  assert.ok(t.c.length > 20);
  assert.ok(t.p.every((p) => PLACE_KINDS.includes(p[2])));
});
