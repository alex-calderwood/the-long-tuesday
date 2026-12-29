import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { makeSearchIndex, search } from './10-find-the-destination.js';
import { composeAddress, looksLikeAddress, lookUpAddress, findDestination, GEOCODE_URL } from './12-look-up-the-address.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

const tilesDir = fileURLToPath(new URL('../map/tiles/', import.meta.url));
const keys = JSON.parse(readFileSync(join(tilesDir, 'index.json'), 'utf8')).tiles;
const index = makeSearchIndex(keys.map((k) => JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'))));
// Real answers from the Photon geocoder, saved once (see the README); no test touches the network.
const saved = JSON.parse(readFileSync(new URL('./12-look-up-the-address.fixture.json', import.meta.url), 'utf8'));
const wsp = { lat: 40.7308, lon: -73.9973 };

const stub = (log = []) => async (url) => {
  log.push(String(url));
  const q = new URL(url, 'https://site.example').searchParams.get('q');
  return { ok: true, json: async () => saved[q] || { features: [] } };
};

test('the cause: the offline index holds street and place names only, so a street address finds nothing', () => {
  assert.deepEqual(search(index, '490 Riverside Drive', { near: wsp }), []);
  assert.deepEqual(search(index, '350 5th Ave', { near: wsp }), []);
});

test('an address is told from a name: a house number up front, then letters', () => {
  assert.ok(looksLikeAddress('490 Riverside Drive'));
  assert.ok(looksLikeAddress('350 5th Ave'));
  assert.ok(looksLikeAddress('186-12 Midland Pkwy'));
  assert.ok(!looksLikeAddress('union square'));
  assert.ok(!looksLikeAddress('490'));
  assert.ok(!looksLikeAddress('5th Ave'));
});

test('the address is composed the way City Edit does it: house and street on one line, then one place name', () => {
  const f = (i) => ({ lat: 0, lon: 0, props: saved['490 Riverside Drive'].features[i].properties });
  assert.equal(composeAddress(f(0)), '490 Riverside Drive, Morningside Heights');
  assert.equal(composeAddress({ props: { name: 'Empire State Building', housenumber: '350', street: '5th Avenue', locality: 'Koreatown' } }), 'Empire State Building, 350 5th Avenue, Koreatown');
  assert.equal(composeAddress({ props: {} }), '');
});

test('"490 Riverside Drive" is found, with the point it stands on', async () => {
  const r = await lookUpAddress('490 Riverside Drive', index, { fetchFn: stub() });
  assert.equal(r.length, 1);
  assert.equal(r[0].kind, 'address');
  assert.equal(r[0].name, '490 Riverside Drive, Morningside Heights');
  assert.ok(distanceMeters(r[0], { lat: 40.8118, lon: -73.9630 }) < 5);
});

test('the same address once, however many places share it', async () => {
  const r = await lookUpAddress('350 5th Ave', index, { fetchFn: stub() });
  const names = r.map((x) => x.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes('Empire State Building, 350 5th Avenue, Koreatown'));
});

test('a hit outside the cities the game has tiles for is dropped (River Road in New Jersey)', async () => {
  const r = await lookUpAddress('490 Riv', index, { fetchFn: stub(), near: wsp });
  assert.ok(!r.some((x) => /River Road/.test(x.name)), r.map((x) => x.name).join(' | '));
});

test('what leaves the phone is the text and roughly where you are, to about 10 km, and no ids', async () => {
  const log = [];
  await lookUpAddress('490 Riverside Drive', index, { fetchFn: stub(log), near: wsp });
  assert.equal(log.length, 1);
  const u = new URL(log[0], 'https://site.example');
  assert.equal(u.pathname, GEOCODE_URL); // the game's own site, never a third party from the browser
  assert.equal(u.origin, 'https://site.example');
  assert.deepEqual([...u.searchParams], [['q', '490 Riverside Drive'], ['near', '40.7,-74.0']]);
  assert.ok(!log[0].includes(String(wsp.lat)) && !log[0].includes(String(wsp.lon)), 'the player position is not sent');
});

test('"<number> <short fragment>": the street is learned from the fragment, then asked again with the number', async () => {
  const calls = [];
  const fetchFn = async (url) => {
    const q = new URL(url, 'https://site.example').searchParams.get('q');
    calls.push(q);
    if (q === '490 Riv') return { ok: true, json: async () => ({ features: [] }) };
    if (q === 'Riv') return { ok: true, json: async () => saved.Riv };
    if (q === '490 Riverside Drive') return { ok: true, json: async () => saved['490 Riverside Drive'] };
    return { ok: true, json: async () => ({ features: [] }) };
  };
  const r = await lookUpAddress('490 Riv', index, { fetchFn, near: wsp });
  assert.ok(calls.includes('Riv') && calls.includes('490 Riverside Drive'), calls.join(' | '));
  assert.equal(r[0].name, '490 Riverside Drive, Morningside Heights');
});

test('no answer from the service (offline, slow, refused) is an empty list marked failed, never an error', async () => {
  for (const fetchFn of [async () => { throw new Error('offline'); }, async () => ({ ok: false, status: 503 }), (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))))]) {
    const r = await lookUpAddress('490 Riverside Drive', index, { fetchFn, timeoutMs: 20 });
    assert.deepEqual([...r], []);
    assert.equal(r.failed, true, 'the screen can tell "no answer" from "no such address"');
  }
});

test('a service that answered with nothing is "no such address", not a failure', async () => {
  const r = await lookUpAddress('999999 Nowhere Lane', index, { fetchFn: async () => ({ ok: true, json: async () => ({ features: [] }) }) });
  assert.deepEqual([...r], []);
  assert.ok(!r.failed);
});

test('the destination field carries the failure on, when nothing at all can be shown', async () => {
  const r = await findDestination(index, '490 Riverside Drive', { fetchFn: async () => { throw new Error('offline'); } });
  assert.equal(r.failed, true);
});

test('queries that are not addresses never leave the phone when the offline index has an answer', async () => {
  const log = [];
  const r = await findDestination(index, 'union square', { near: wsp, fetchFn: stub(log) });
  assert.ok(r.length >= 1);
  assert.equal(log.length, 0);
});

test('an address search shows addresses first, then offline matches, at most five', async () => {
  const r = await findDestination(index, '490 Riverside Drive', { near: wsp, fetchFn: stub() });
  assert.equal(r[0].kind, 'address');
  assert.ok(r.length <= 5);
});

test('a name the offline index does not know is tried on the service too, and an offline failure still leaves the offline list', async () => {
  const log = [];
  const r = await findDestination(index, 'zzqx plover', { near: wsp, fetchFn: stub(log) });
  assert.deepEqual(r, []);
  assert.equal(log.length, 1);
  const off = await findDestination(index, 'bleecker st', { near: wsp, fetchFn: async () => { throw new Error('x'); } });
  assert.ok(off.some((x) => x.kind === 'street'));
});

test('short queries wait; an empty index still answers from the service', async () => {
  assert.deepEqual(await findDestination(index, '41', { near: wsp, fetchFn: stub() }), []);
  const r = await findDestination(null, '490 Riverside Drive', { near: wsp, fetchFn: stub() });
  assert.equal(r[0].kind, 'address');
});

test('away from New York: the player\'s rough position goes along, far hits are dropped, and New York\'s own streets are not offered', async () => {
  const chicago = { lat: 41.8781, lon: -87.6298 };
  const log = [];
  const hit = (street, lat, lon) => ({ properties: { street, housenumber: '1', city: 'Chicago' }, geometry: { coordinates: [lon, lat] } });
  const fetchFn = async (url) => { log.push(new URL(url, 'https://site.example')); return { ok: true, json: async () => ({ features: [hit('Bleecker Street', 41.88, -87.63), hit('Far Street', 42.2, -87.63)] }) }; };
  const r = await findDestination(index, 'bleecker st', { near: chicago, fetchFn });
  assert.deepEqual(r.map((x) => x.name), ['1 Bleecker Street, Chicago']);
  assert.equal(log[0].searchParams.get('near'), '41.9,-87.6');
});

test('before there is a location no city is assumed: the whole world is asked, nothing is dropped, and the offline New York index stays out', async () => {
  const log = [];
  const fetchFn = async (url) => { log.push(new URL(url, 'https://site.example')); return { ok: true, json: async () => ({ features: [{ properties: { name: 'Bleecker Street', city: 'Utica' }, geometry: { coordinates: [-75.2, 43.1] } }] }) }; };
  const r = await findDestination(index, 'bleecker st', { fetchFn });
  assert.deepEqual(r.map((x) => x.name), ['Bleecker Street, Utica']);
  assert.deepEqual([...log[0].searchParams.keys()], ['q']);
});
test('a house number with hardly any street is not asked about', async () => {
  const log = [];
  for (const q of ['4', '42', '424', '424 ', '424 A', '424 Ar', 'ab']) assert.deepEqual(await findDestination(index, q, { near: wsp, fetchFn: stub(log) }), [], q);
  assert.equal(log.length, 0);
});
test('typing on gives up the lookup under way, and it asks nothing more', async () => {
  const log = [], ctl = new AbortController();
  const fetchFn = (url, { signal }) => { log.push(url); return new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('aborted')))); };
  const r = findDestination(null, '490 Riverside', { near: wsp, fetchFn, signal: ctl.signal });
  ctl.abort();
  assert.deepEqual([...await r], []);
  assert.equal(log.length, 1);
});

test('too many lookups (429) is an empty list marked busy, and the lookup stops asking', async () => {
  let calls = 0;
  const r = await findDestination(null, '424 Arrow Hill Drive', { fetchFn: async () => { calls++; return { ok: false, status: 429 }; } });
  assert.deepEqual([r.length, r.failed, r.busy, calls], [0, true, true, 1]);
  const down = await findDestination(null, '424 Arrow Hill Drive', { fetchFn: async () => ({ ok: false, status: 502 }) });
  assert.deepEqual([down.failed, down.busy], [true, undefined]);
});
test('a limit met halfway through one lookup says busy, not that there is no such address', async () => {
  let calls = 0;
  const r = await findDestination(null, '424 Arrow Hill Drive', { fetchFn: async () => (calls++ ? { ok: false, status: 429 } : { ok: true, status: 200, json: async () => ({ features: [] }) }) });
  assert.deepEqual([r.length, r.busy, calls], [0, true, 2]);
});
