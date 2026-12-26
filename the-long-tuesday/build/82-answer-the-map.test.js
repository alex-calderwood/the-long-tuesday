import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxOf, onRequestGet } from '../functions/api/area.js';

const whole = '{"elements":[]}';
const reply = (text, ok = true) => ({ ok, text: async () => text });
const fakeCache = () => { const m = new Map(); return { m, match: async (k) => m.get(k.url)?.clone(), put: async (k, r) => { m.set(k.url, r); } }; };
const call = (k, deps) => onRequestGet({ request: new Request(`https://site.example/api/area?k=${encodeURIComponent(k)}`), deps: { pauses: [0, 0, 0], ...deps } });

test('a block is a square of a fixed grid; anything else is refused before any service is asked', async () => {
  assert.deepEqual(boxOf('838_-1753'), [41.9, -87.65, 41.95, -87.6]);
  let calls = 0;
  for (const k of ['', '1', '1_2_3', 'a_b', '1.5_2', '1800_0', '0_3600', '1_1];out;']) assert.equal((await call(k, { cache: fakeCache(), fetchFn: async () => { calls++; return reply(whole); } })).status, 400, k);
  assert.equal(calls, 0);
});

test('the map is handed on as it came, kept 30 days, and asked for once', async () => {
  let calls = 0; let sent;
  const deps = { cache: fakeCache(), fetchFn: async (url, o) => { calls++; sent = o; return reply(whole); } };
  const a = await call('838_-1753', deps);
  assert.equal(a.status, 200); assert.equal(await a.text(), whole);
  assert.equal(a.headers.get('cache-control'), 'public, max-age=2592000');
  assert.match(sent.headers['user-agent'], /^running-story-map\//);
  assert.match(sent.body.get('data'), /bbox:41\.9,-87\.65,41\.95,-87\.6\]/);
  await call('838_-1753', deps);
  assert.equal(calls, 1);
});

test('a server that is down, or ran out of time halfway, passes the question to the next; with none left it is a 502, not kept', async () => {
  const half = '{"elements":[],"remark": "runtime error: Query timed out"}';
  let n = 0;
  assert.equal((await call('838_-1753', { cache: fakeCache(), fetchFn: async () => (n++ ? reply(whole) : reply(half)) })).status, 200);
  const cache = fakeCache();
  const res = await call('838_-1753', { cache, fetchFn: async () => { throw new Error('down'); } });
  assert.equal(res.status, 502); assert.equal(cache.m.size, 0);
});

test('turned away by both servers for asking too often, the first is asked once more', async () => {
  const asked = [];
  const res = await call('838_-1753', { cache: fakeCache(), fetchFn: async (url) => { asked.push(new URL(url).host); return asked.length < 3 ? { ok: false, status: 429 } : reply(whole); } });
  assert.equal(res.status, 200);
  assert.equal(asked.length, 3); assert.equal(asked[2], asked[0]); assert.notEqual(asked[1], asked[0]);
});

test('a busy server is asked again for as long as there is time; one that does not answer at all is left alone', async () => {
  const asked = [];
  const busy = (url) => { const host = new URL(url).host; asked.push(host); if (host === 'overpass-api.de') throw new TypeError('connection reset'); return asked.length < 5 ? { ok: false, status: 504 } : reply(whole); };
  const res = await call('838_-1753', { cache: fakeCache(), pauses: [0, 0, 0, 0, 0], fetchFn: async (url) => busy(url) });
  assert.equal(res.status, 200);
  assert.equal(asked.filter((h) => h === 'overpass-api.de').length, 1);
  asked.length = 0;
  await call('839_-1753', { cache: fakeCache(), pauses: [0, 0, 0, 0, 0], fetchFn: async (url) => { asked.push(new URL(url).host); return reply(whole); } });
  assert.deepEqual(asked, ['overpass.private.coffee'], 'the next block goes to the one that answers');
  let clock = 0;
  const late = await call('840_-1753', { cache: fakeCache(), pauses: [0, 0, 0], budgetMs: 100, now: () => { clock += 40; return clock; }, fetchFn: async () => ({ ok: false, status: 504 }) });
  assert.equal(late.status, 502);
});
