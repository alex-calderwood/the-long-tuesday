import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, networkOf, overLimit } from '../functions/count-lookups.js';
import { tilesOver } from '../navigation/26-read-the-vector-tiles.js';
import { boxOf, onRequestGet as area } from '../functions/api/area.js';
import { onRequestGet as geocode } from '../functions/api/geocode.js';

// A cache that keeps what it is given, as one of Cloudflare's data centers does. slow: every read takes a moment, as real ones do.
const fakeCache = (slow = 0) => {
  const m = new Map(); // url -> [bytes, headers]
  return {
    match: async (k) => { if (slow) await new Promise((go) => setTimeout(go, slow)); const hit = m.get(k.url); return hit && new Response(...hit); },
    put: async (k, r) => { m.set(k.url, [await r.arrayBuffer(), { headers: r.headers }]); },
  };
};
const NOON = Date.UTC(2030, 0, 1, 12, 10);
let day = 0; // each test has a day of its own: what one counted is still in memory for the next
const aNewDay = () => NOON + (++day) * 86400000;
const from = (ip, path = '/api/area?k=1_1') => new Request(`https://site.example${path}`, { headers: ip ? { 'cf-connecting-ip': ip } : {} });
const ask = (ip, deps, kind = 'area') => overLimit(kind, { request: from(ip), deps });
const times = async (n, fn) => { let last; for (let i = 0; i < n; i++) last = await fn(i); return last; };

test('a visitor may ask up to the limit, is then told to wait, and may ask again the next hour; others are not held up', async () => {
  const now = aNewDay(), deps = { counts: fakeCache(), now: () => now };
  assert.equal(await times(LIMITS.area.visitor, () => ask('192.0.2.1', deps)), null);
  const no = await ask('192.0.2.1', deps);
  assert.equal(no.status, 429);
  assert.equal(no.headers.get('retry-after'), String(50 * 60), 'it is ten past');
  assert.equal(no.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await no.json(), { error: 'busy' });
  assert.equal(await ask('192.0.2.2', deps), null, 'somebody else');
  assert.equal(await ask('192.0.2.1', deps, 'geocode'), null, 'the map and addresses are counted apart');
  assert.equal(await ask('192.0.2.1', { ...deps, now: () => now + 50 * 60000 }), null, 'the next hour');
});

test('everybody together has a limit for the day, and a lookup that was refused is not counted', async () => {
  const now = aNewDay(), deps = { counts: fakeCache(), now: () => now, limits: { visitor: 2, all: 5 } };
  await times(10, () => ask('192.0.2.1', deps)); // two are let through, eight are not
  assert.equal(await times(3, (i) => ask(`192.0.2.${10 + i}`, deps)), null);
  const no = await ask('192.0.2.99', deps);
  assert.equal(no.status, 429);
  assert.equal(no.headers.get('retry-after'), String((11 * 60 + 50) * 60), 'until midnight, UTC');
  assert.equal(await ask('192.0.2.99', { ...deps, now: () => now + 86400000 }), null);
});

test('many at the same moment are each counted, and another copy of the function reads the same count from the cache', async () => {
  const now = aNewDay(), counts = fakeCache(2), deps = { counts, now: () => now, limits: { visitor: 5, all: 100 } };
  const all = await Promise.all(Array.from({ length: 20 }, () => ask('192.0.2.1', deps)));
  assert.equal(all.filter((r) => r === null).length, 5);
  const copy = await import('../functions/count-lookups.js?another-copy');
  assert.equal((await copy.overLimit('area', { request: from('192.0.2.1'), deps })).status, 429);
});

test('no address is kept or put in a name: only a salted hash, under a new salt each hour, gone when the hour or the day is', async () => {
  const now = aNewDay(), kept = [], counts = fakeCache(), put = counts.put;
  counts.put = async (k, r) => { kept.push([k.url, r.headers.get('cache-control'), await r.clone().text()]); return put(k, r); };
  const said = []; const log = console.log; console.log = (...a) => said.push(a);
  try {
    await ask('192.0.2.77', { counts, now: () => now });
    await ask('192.0.2.77', { counts, now: () => now + 3600000 });
  } finally { console.log = log; }
  assert.deepEqual(said, []);
  assert.doesNotMatch(JSON.stringify(kept), /192\.0\.2|192%2E/);
  const visitor = kept.map(([url]) => url).filter((u) => /\/area\/[0-9a-f]{64}\//.test(u));
  assert.equal(visitor.length, 2);
  assert.notEqual(visitor[0].match(/[0-9a-f]{64}/)[0], visitor[1].match(/[0-9a-f]{64}/)[0], 'the same visitor cannot be followed from hour to hour');
  for (const [url, keep] of kept) assert.ok(Number(/max-age=(\d+)/.exec(keep)[1]) <= (url.includes('/all/') ? 86400 : 3600), `${url} ${keep}`);
});

test('an IPv6 visitor is the network of a home or a phone, not one of its endless addresses', () => {
  assert.equal(networkOf('192.0.2.1'), '192.0.2.1');
  assert.equal(networkOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), networkOf('2001:0db8:0001:0002::1'));
  assert.notEqual(networkOf('2001:db8:1:2::1'), networkOf('2001:db8:1:3::1'));
  assert.equal(networkOf('2001:db8::1'), '2001:db8:0:0');
});

test('no cache, or one that fails: the copy in memory still counts, and nobody is refused by mistake', async () => {
  const broken = { match: async () => { throw new Error('no'); }, put: async () => { throw new Error('no'); } };
  for (const counts of [null, broken]) {
    const now = aNewDay(), deps = { counts, now: () => now, limits: { visitor: 2, all: 100 } };
    assert.equal(await times(2, () => ask('192.0.2.1', deps)), null);
    assert.equal((await ask('192.0.2.1', deps)).status, 429);
  }
});

test('on your own computer there is no address, so only the limit for everybody holds', async () => {
  const now = aNewDay(), deps = { counts: null, now: () => now, limits: { visitor: 1, all: 3 } };
  assert.equal(await times(3, () => ask(null, deps)), null);
  assert.equal((await ask(null, deps)).status, 429);
});

const map = (url) => url.endsWith('/planet')
  ? { ok: true, json: async () => ({ tiles: ['https://tiles.example/{z}/{x}/{y}.pbf'] }) }
  : { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
const found = () => ({ ok: true, json: async () => ({ features: [] }) });
for (const [name, route, path, answer] of [
  ['the map', area, (i) => `/api/area?k=${i}_1`, map],
  ['addresses', geocode, (i) => `/api/geocode?q=Riverside+${i}`, found],
]) test(`${name}: over the limit no service is asked, and what is already kept is still handed out and counts for nothing`, async () => {
  const now = aNewDay(); let asked = 0;
  const deps = { cache: fakeCache(), counts: fakeCache(), limits: { visitor: 2, all: 100 }, now: () => now, fetchFn: async (url) => { asked++; return answer(url); } };
  const get = (i, ip = '192.0.2.1') => route({ request: from(ip, path(i)), deps });
  assert.equal((await get(100)).status, 200);
  await times(10, () => get(100)); // kept: none of these is counted
  assert.equal((await get(101)).status, 200);
  const expected = route === area ? 2 + tilesOver(boxOf('100_1')).length + tilesOver(boxOf('101_1')).length : 2;
  assert.equal(asked, expected);
  assert.equal((await get(102)).status, 429);
  assert.equal(asked, expected, 'nobody outside was asked');
  assert.equal((await get(100)).status, 200, 'kept');
  assert.equal((await get(102, '192.0.2.2')).status, 200, 'another visitor');
  assert.equal((await get(102)).status, 200, 'and now it is kept for the first one too');
});
