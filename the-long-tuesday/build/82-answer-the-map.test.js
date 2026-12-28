import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, onRequestGet } from '../functions/api/area.js';
import { readBlock, tilesOver } from '../navigation/26-read-the-vector-tiles.js';

const fakeCache = () => { const m = new Map(); return { m, match: async (k) => m.get(k.url)?.clone(), put: async (k, r) => { m.set(k.url, r); } }; };
const call = (k, deps) => onRequestGet({ request: new Request(`https://site.example/api/area?k=${encodeURIComponent(k)}`), deps });
const list = { ok: true, status: 200, json: async () => ({ tiles: ['https://tiles.example/new/{z}/{x}/{y}.pbf'] }) };
const tile = { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) };
const answers = (one) => async (url, o) => (String(url).endsWith('/planet') ? list : one(url, o));

test('a block is a square of a fixed grid; anything else is refused before any service is asked', async () => {
  assert.deepEqual(boxOf('838_-1753'), [41.9, -87.65, 41.95, -87.6]);
  let calls = 0;
  for (const k of ['', '1', '1_2_3', 'a_b', '1.5_2', '1800_0', '0_3600', '1_1];out;']) assert.equal((await call(k, { cache: fakeCache(), fetchFn: async () => { calls++; return tile; } })).status, 400, k);
  assert.equal(calls, 0);
});
test('every tile over the block is asked for once, four at a time at most, and the block is kept 30 days', async () => {
  const asked = [], cache = fakeCache();
  let now = 0, most = 0, sent;
  const deps = { cache, fetchFn: answers(async (url, o) => { sent = o; asked.push(url); most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 1)); now--; return tile; }) };
  const a = await call('838_-1753', deps);
  assert.equal(a.status, 200);
  assert.equal(a.headers.get('cache-control'), 'public, max-age=2592000');
  assert.deepEqual([...asked].sort(), tilesOver(boxOf('838_-1753')).map((t) => `https://tiles.example/new/14/${t.x}/${t.y}.pbf`).sort());
  assert.ok(most <= 4, `${most} at once`);
  assert.match(sent.headers['user-agent'], /^running-story-map\//);
  const n = asked.length;
  await call('838_-1753', deps);
  assert.equal(asked.length, n);
});
test('a tile that fails is asked for once more; if it still fails it is a 502, and a map with a hole is not kept', async () => {
  let n = 0;
  assert.equal((await call('838_-1753', { cache: fakeCache(), fetchFn: answers(async () => (n++ ? tile : { ok: false, status: 503 })) })).status, 200);
  const cache = fakeCache();
  let asked = 0;
  assert.equal((await call('838_-1753', { cache, fetchFn: answers(async () => { asked++; return { ok: false, status: 503 }; }) })).status, 502);
  assert.equal(cache.m.size, 0);
  assert.ok(asked <= 8, 'it does not go on asking');
  assert.equal((await call('838_-1753', { cache, fetchFn: async () => { throw new Error('down'); } })).status, 502);
});
test('no tile at all, as in the middle of the sea, is an empty map and not a failure', async () => {
  const r = await call('0_-600', { cache: fakeCache(), fetchFn: answers(async () => ({ ok: false, status: 404 })) });
  assert.equal(r.status, 200);
  assert.deepEqual(readBlock(await r.arrayBuffer()), { elements: [] });
});
