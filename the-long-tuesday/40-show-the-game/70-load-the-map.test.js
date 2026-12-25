import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap } from './70-load-the-map.js';

const tile = (k) => ({ k, s: [['A Street', [0, 0, 100, 0]]], c: [], p: [[10, 10, 'green', `Park ${k}`]] });
function fakeFetch(keys) {
  const calls = [];
  const f = async (url) => {
    calls.push(url);
    if (url.endsWith('index.json')) return { ok: true, json: async () => ({ tiles: keys }) };
    const k = url.match(/([\d_-]+)\.json$/)[1];
    return keys.includes(k) ? { ok: true, json: async () => tile(k) } : { ok: false, json: async () => { throw new Error('404'); } };
  };
  f.calls = calls;
  return f;
}

test('loads your tile and its neighbors that exist, and says you are covered', async () => {
  const f = fakeFetch(['4073_-7400', '4074_-7400']);
  const m = makeMap(f);
  const r = await m.around(40.7308, -73.9973);
  assert.equal(r.covered, true);
  assert.deepEqual(r.data.places.map((p) => p.name).sort(), ['Park 4073_-7400', 'Park 4074_-7400']);
  assert.equal(f.calls.filter((u) => !u.endsWith('index.json')).length, 2, 'tiles that are not on the map are never requested');
});

test('each tile is fetched once, however often you ask', async () => {
  const f = fakeFetch(['4073_-7400']);
  const m = makeMap(f);
  await m.around(40.7308, -73.9973); await m.around(40.7310, -73.9970); await m.around(40.7308, -73.9973);
  assert.equal(f.calls.filter((u) => u.includes('4073_-7400.json')).length, 1);
  assert.equal(f.calls.filter((u) => u.endsWith('index.json')).length, 1);
});

test('outside the map (or no index at all): not covered, no data, no crash', async () => {
  const m = makeMap(fakeFetch(['4073_-7400']));
  const r = await m.around(37.77, -122.42);
  assert.deepEqual([r.covered, r.data.places.length], [false, 0]);
  const broken = makeMap(async () => { throw new Error('offline'); });
  assert.equal((await broken.around(40.7308, -73.9973)).covered, false);
});
