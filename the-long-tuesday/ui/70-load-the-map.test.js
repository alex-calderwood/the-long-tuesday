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

test('outside New York with no answer (or no index at all): not covered, no data, no crash', async () => {
  const m = makeMap(fakeFetch(['4073_-7400']));
  const r = await m.around(37.77, -122.42);
  assert.deepEqual([r.covered, r.data.places.length], [false, 0]);
  const broken = makeMap(async () => { throw new Error('offline'); });
  assert.equal((await broken.around(40.7308, -73.9973)).covered, false);
});

// Two streets that cross, and a park, in San Francisco; one street runs on out of the block.
const SF = { lat: 37.7749, lon: -122.4194 };
const g = (...p) => p.map(([lat, lon]) => ({ lat, lon }));
const answer = { elements: [
  { type: 'way', tags: { highway: 'residential', name: 'Oak Street' }, geometry: g([37.775, -122.42], [37.775, -122.419], [37.775, -122.3]) },
  { type: 'way', tags: { highway: 'residential', name: 'Gough Street' }, geometry: g([37.774, -122.419], [37.775, -122.419]) },
  { type: 'node', tags: { leisure: 'park', name: 'A Park' }, lat: 37.776, lon: -122.418 },
] };
const away = (respond, statics = ['4073_-7400']) => {
  const still = fakeFetch(statics);
  const f = async (url) => { if (!url.startsWith('/api/area')) return still(url); f.asked.push(url); return respond(url); };
  f.asked = [];
  return f;
};

test('anywhere else the map comes live, by the block, and each block once', async () => {
  const f = away(async () => ({ ok: true, json: async () => answer }));
  const m = makeMap(f);
  const r = await m.around(SF.lat, SF.lon);
  assert.equal(r.covered, true);
  assert.deepEqual(r.data.places.map((p) => p.name), ['A Park']);
  assert.deepEqual(r.data.corners.map((c) => c.names), [['Gough Street', 'Oak Street']]);
  const n = f.asked.length;
  assert.ok(n >= 1 && n <= 4);
  await m.around(SF.lat, SF.lon);
  assert.equal(f.asked.length, n);
  assert.ok(f.asked.every((u) => /^\/api\/area\?k=-?\d+_-?\d+$/.test(u)), 'only the block is sent, never the position');
});

test('a live map that does not come is not covered, and is asked for again', async () => {
  let up = false;
  const m = makeMap(away(async () => (up ? { ok: true, json: async () => answer } : { ok: false })));
  assert.equal((await m.around(SF.lat, SF.lon)).covered, false);
  up = true;
  assert.equal((await m.around(SF.lat, SF.lon)).covered, true);
});

test('in New York nothing is asked for live, not even past the edge of the tiles', async () => {
  const f = away(async () => { throw new Error('asked'); });
  const m = makeMap(f);
  await m.around(40.7308, -73.9973);
  await m.load(['4073_-7400', '4000_-7400'], [{ lat: 40.7308, lon: -73.9973 }]);
  assert.equal(f.asked.length, 0);
});

test('when this site says a lot has been asked for (429), the map says it is busy; a block that comes later clears it', async () => {
  let status = 429;
  const f = away(async () => (status === 200 ? { ok: true, status, json: async () => answer } : { ok: false, status }));
  const m = makeMap(f);
  const first = await m.around(SF.lat, SF.lon);
  assert.deepEqual([first.covered, first.busy], [false, true]);
  status = 502;
  assert.equal((await m.around(SF.lat, SF.lon)).busy, false, 'down is not busy');
  status = 200;
  const then = await m.around(SF.lat, SF.lon);
  assert.deepEqual([then.covered, then.busy], [true, false]);
});

test('a refused block is tried once per load, while nearby blocks still draw and a binary answer clears the refusal', async () => {
  let refused = true;
  const f = away(async (url) => {
    if (!url.endsWith('755_-2449')) return { ok: true, json: async () => ({ elements: [] }) };
    return refused ? { ok: false, status: 429 } : new Response(new Uint8Array(), { headers: { 'content-type': 'application/x-protobuf' } });
  });
  const m = makeMap(f);
  const parts = [];
  const first = await m.around(SF.lat, SF.lon, 3000, { onPart: (d) => parts.push(d) });
  await new Promise((go) => setTimeout(go, 0));
  assert.equal(f.asked.filter((u) => u.endsWith('755_-2449')).length, 1);
  assert.equal(first.busy, true);
  assert.ok(parts.length > 0);
  refused = false;
  const next = await m.around(SF.lat, SF.lon);
  assert.deepEqual([next.covered, next.busy], [true, false]);
});
