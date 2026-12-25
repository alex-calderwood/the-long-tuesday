import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { decodeTile, mergeTiles } from '../35-find-your-way/20-read-the-tiles.js';
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';
import { makeSearchIndex, normalize, search, cornersOf, nearestOnStreet } from './10-find-the-destination.js';

const tilesDir = fileURLToPath(new URL('../60-map-the-city/tiles/', import.meta.url));
const keys = JSON.parse(readFileSync(join(tilesDir, 'index.json'), 'utf8')).tiles;
const raw = (k) => JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'));
const index = makeSearchIndex(keys.map(raw));
const load = (ks) => mergeTiles(ks.map((k) => decodeTile(raw(k))));
const wsp = { lat: 40.7308, lon: -73.9973 }; // Washington Square

test('the index holds every street name with its tiles, and every named place, in well under a megabyte', () => {
  assert.ok(index.streets.length > 11000 && index.places.length > 11000);
  const size = JSON.stringify(index).length;
  assert.ok(size < 1.1e6, `${size} bytes`);
});

test('words are matched loosely: case, punctuation, St and Street, W and West, 4th and 4', () => {
  assert.equal(normalize('W. 4th St'), 'west 4 street');
  assert.equal(normalize('5th Ave'), '5 avenue');
  assert.equal(normalize("St. Mark's Pl"), 'saint marks place');
});

test('a place by name, nearest first', () => {
  const r = search(index, 'union square', { near: wsp });
  assert.ok(r.length >= 1 && r.length <= 5);
  const u = r.find((x) => x.kind === 'place' && /Union Square/.test(x.name));
  assert.ok(u, r.map((x) => x.name).join(' | '));
  assert.ok(distanceMeters(u, { lat: 40.7359, lon: -73.9906 }) < 400);
});

test('a street by name, then the point on it nearest to you', () => {
  const r = search(index, 'bleecker st', { near: wsp });
  const st = r.find((x) => x.kind === 'street');
  assert.equal(st.name, 'Bleecker Street');
  const p = nearestOnStreet(load(st.tiles), 'Bleecker Street', wsp);
  assert.ok(p && distanceMeters(p, wsp) < 500);
  assert.equal(p.name, 'Bleecker Street');
});

test('two cross streets: "&", "and" or "at", found in the tiles where both run', () => {
  for (const q of ['Bleecker & MacDougal', 'bleecker and macdougal st', 'Bleecker St at Macdougal']) {
    const r = search(index, q, { near: wsp });
    const c = r.find((x) => x.kind === 'corner');
    assert.ok(c, `${q}: ${r.map((x) => x.name).join(' | ')}`);
    const corners = cornersOf(load(c.tiles), c.a, c.b, wsp);
    assert.ok(corners.length >= 1);
    assert.equal(corners[0].name, 'Bleecker Street & MacDougal Street');
    assert.ok(distanceMeters(corners[0], wsp) < 400);
  }
});

test('nothing found is an empty list, and short queries wait', () => {
  assert.deepEqual(search(index, 'zzqx plover', { near: wsp }), []);
  assert.deepEqual(search(index, 'a', { near: wsp }), []);
});

test('without a location, results still come, by name', () => {
  const r = search(index, 'union square');
  assert.ok(r.length >= 1);
});
