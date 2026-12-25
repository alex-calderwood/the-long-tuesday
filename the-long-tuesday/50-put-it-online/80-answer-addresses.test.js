import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geocode, fromNominatim, onRequestGet } from '../functions/api/geocode.js';

const photonAnswer = { features: [{ type: 'Feature', properties: { housenumber: '490', street: 'Riverside Drive' }, geometry: { type: 'Point', coordinates: [-73.9630, 40.8118] } }] };
const nominatimAnswer = [{ lat: '40.8118', lon: '-73.9630', name: '', address: { house_number: '490', road: 'Riverside Drive', suburb: 'Morningside Heights', borough: 'Manhattan', city: 'New York' } }];
const ok = (body) => ({ ok: true, json: async () => body });
const fakeCache = () => { const m = new Map(); return { match: async (k) => m.get(k.url)?.clone(), put: async (k, r) => { m.set(k.url, r); } }; };
const call = (q, deps) => onRequestGet({ request: new Request(`https://running-story.pages.dev/api/geocode${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`), deps });

test('Photon is asked by the server, with a User-Agent naming the game and the fixed city box', async () => {
  const seen = [];
  const r = await geocode('490 Riverside Drive', { fetchFn: async (url, o) => { seen.push({ url: String(url), ua: o.headers['user-agent'] }); return ok(photonAnswer); } });
  assert.equal(r.source, 'photon');
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /^https:\/\/photon\.komoot\.io\/api\/\?/);
  assert.match(seen[0].ua, /^running-story-address-lookup\//);
  const u = new URL(seen[0].url);
  assert.equal(u.searchParams.get('bbox'), '-74.26,40.49,-73.69,40.92');
  assert.equal(u.searchParams.get('q'), '490 Riverside Drive');
});

test('when Photon fails, Nominatim answers in Photon\'s shape', async () => {
  const r = await geocode('490 Riverside Drive', { fetchFn: async (url) => (String(url).includes('photon') ? { ok: false, status: 403 } : ok(nominatimAnswer)) });
  assert.equal(r.source, 'nominatim');
  const p = r.body.features[0].properties;
  assert.equal(p.housenumber, '490'); assert.equal(p.street, 'Riverside Drive'); assert.equal(p.locality, 'Morningside Heights');
  assert.deepEqual(r.body.features[0].geometry.coordinates, [-73.9630, 40.8118]);
});

test('Photon answering with no features is an answer: no second service is asked', async () => {
  let calls = 0;
  const r = await geocode('1 Nowhere Lane', { fetchFn: async () => { calls++; return ok({ features: [] }); } });
  assert.equal(r.source, 'photon'); assert.equal(calls, 1);
});

test('both services down: nothing, so the route says 502 and caches nothing', async () => {
  assert.equal(await geocode('490 Riverside Drive', { fetchFn: async () => { throw new Error('down'); }, timeoutMs: 20 }), null);
  const cache = fakeCache();
  const res = await call('490 Riverside Drive', { fetchFn: async () => ({ ok: false, status: 500 }), cache });
  assert.equal(res.status, 502);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(await cache.match(new Request('https://running-story.pages.dev/api/geocode?q=490%20riverside%20drive')), undefined);
});

test('the route answers 200 JSON, keeps the answer a day and serves the second ask from the cache', async () => {
  const cache = fakeCache(); let calls = 0;
  const deps = { cache, fetchFn: async () => { calls++; return ok(photonAnswer); } };
  const a = await call('490 Riverside Drive', deps);
  assert.equal(a.status, 200);
  assert.equal(a.headers.get('cache-control'), 'public, max-age=86400');
  assert.equal(a.headers.get('x-geocoder'), 'photon');
  assert.deepEqual(await a.json(), photonAnswer);
  const b = await call('490  RIVERSIDE drive', deps);
  assert.equal(b.status, 200); assert.equal(calls, 1, 'same text in other spacing and case is one lookup');
});

test('a missing, short or long q is refused before any service is asked', async () => {
  let calls = 0; const deps = { cache: fakeCache(), fetchFn: async () => { calls++; return ok(photonAnswer); } };
  for (const q of [undefined, '', 'ab', 'x'.repeat(101)]) assert.equal((await call(q, deps)).status, 400, String(q));
  assert.equal(calls, 0);
});

test('fromNominatim drops rows with no position and names a place that is not the street', () => {
  const f = fromNominatim([{ lat: 'x', lon: 'y', address: {} }, { lat: '40.7', lon: '-74', name: 'Grant\'s Tomb', address: { road: 'Riverside Drive' } }]).features;
  assert.equal(f.length, 1); assert.equal(f[0].properties.name, 'Grant\'s Tomb');
});
