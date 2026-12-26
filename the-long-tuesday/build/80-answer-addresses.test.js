import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geocode, areaNear, fromCensus, fromNominatim, onRequestGet } from '../functions/api/geocode.js';

const photonAnswer = { features: [{ type: 'Feature', properties: { housenumber: '490', street: 'Riverside Drive' }, geometry: { type: 'Point', coordinates: [-73.9630, 40.8118] } }] };
const nominatimAnswer = [{ lat: '40.8118', lon: '-73.9630', name: '', address: { house_number: '490', road: 'Riverside Drive', suburb: 'Morningside Heights', borough: 'Manhattan', city: 'New York' } }];
const ok = (body) => ({ ok: true, json: async () => body });
const fakeCache = () => { const m = new Map(); return { match: async (k) => m.get(k.url)?.clone(), put: async (k, r) => { m.set(k.url, r); } }; };
const call = (q, deps) => onRequestGet({ request: new Request(`https://running-story.pages.dev/api/geocode${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`), deps });

test('Photon is asked by the server, with a User-Agent naming the game, and no city is assumed', async () => {
  const seen = [];
  const r = await geocode('490 Riverside Drive', { fetchFn: async (url, o) => { seen.push({ url: String(url), ua: o.headers['user-agent'] }); return ok(photonAnswer); } });
  assert.equal(r.source, 'photon');
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /^https:\/\/photon\.komoot\.io\/api\/\?/);
  assert.match(seen[0].ua, /^running-story-address-lookup\//);
  const u = new URL(seen[0].url);
  assert.deepEqual([...u.searchParams.keys()], ['q', 'limit']);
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

test('the box is drawn around `near`, rounded to about 10 km, and kept apart in the cache', async () => {
  const seen = []; const cache = fakeCache();
  const deps = { cache, fetchFn: async (url) => { seen.push(new URL(String(url))); return ok(photonAnswer); } };
  const at = (near) => onRequestGet({ request: new Request(`https://site.example/api/geocode?q=main+st&near=${near}`), deps });
  await at('41.8781,-87.6298'); await at('41.9,-87.6'); await call('main st', deps);
  assert.equal(seen.length, 2, 'the same place to a tenth of a degree is one lookup; the whole world is another');
  assert.equal(seen[0].searchParams.get('lat'), '41.9'); assert.equal(seen[0].searchParams.get('lon'), '-87.6');
  const [w, s, e, n] = seen[0].searchParams.get('bbox').split(',').map(Number);
  assert.ok(w < -87.6 && e > -87.6 && s < 41.9 && n > 41.9);
  assert.equal(seen[1].searchParams.get('bbox'), null);
  for (const bad of ['x', '91,0', '41.9', '41.9,-87.6,1']) assert.equal((await at(bad)).status, 400, bad);
});

// ---- house numbers OpenStreetMap does not have ----
const area = areaNear('39.1,-94.6');
const street = { type: 'Feature', properties: { type: 'street', name: 'Elm Drive', postcode: '64101', countrycode: 'US' }, geometry: { type: 'Point', coordinates: [-94.6, 39.1] } };
const match = (x = -94.61, y = 39.11) => ({ matchedAddress: '12 ELM DR, KANSAS CITY, MO, 64101', coordinates: { x, y } });
const services = (census, { house = [], country = 'US' } = {}) => {
  const asked = [];
  const fetchFn = async (url) => {
    const u = new URL(String(url)); asked.push(u);
    if (u.host.includes('census')) return ok({ result: { addressMatches: census } });
    if (u.pathname === '/reverse') return ok({ features: [{ properties: { postcode: '64105', countrycode: country } }] });
    return ok({ features: /^\d/.test(u.searchParams.get('q')) ? house : [{ ...street, properties: { ...street.properties, countrycode: country } }] });
  };
  return { asked, fetchFn };
};
test('a house number OpenStreetMap lacks is found by the Census, with the street under it', async () => {
  const s = services([match()]);
  const r = await geocode('12 Elm Road', { ...s, area });
  assert.equal(r.source, 'census');
  assert.deepEqual(r.body.features[0].properties, { housenumber: '12', street: 'Elm Dr', city: 'Kansas City', state: 'MO', postcode: '64101' });
  assert.deepEqual(r.body.features[0].geometry.coordinates, [-94.61, 39.11]);
  assert.equal(r.body.features[1].properties.name, 'Elm Drive');
  const sent = s.asked.filter((u) => u.host.includes('census')).map((u) => u.searchParams.get('address'));
  assert.ok(sent.includes('12 Elm Drive, 64101'), 'the zip and the spelling come from the street on the map');
});
test('no match, or one far away, still offers the street itself', async () => {
  for (const found of [[], [match(-80, 30)]]) {
    const r = await geocode('12 Elm Road', { ...services(found), area });
    assert.deepEqual(r.body.features.map((f) => f.properties.name), ['Elm Drive']);
  }
});
test('the Census is not asked without a location, outside the United States, or without a house number', async () => {
  const census = (s) => s.asked.filter((u) => u.host.includes('census')).length;
  const nowhere = services([match()]); await geocode('12 Elm Road', { ...nowhere }); assert.equal(census(nowhere), 0);
  const abroad = services([match()], { country: 'FR' }); await geocode('12 Elm Road', { ...abroad, area }); assert.equal(census(abroad), 0);
  const plain = services([match()]); await geocode('Elm Road', { ...plain, area }); assert.equal(census(plain), 0);
});
test('a house number OpenStreetMap has is its answer', async () => {
  const mine = { type: 'Feature', properties: { housenumber: '12', street: 'Elm Drive' }, geometry: { type: 'Point', coordinates: [-94.6, 39.1] } };
  const r = await geocode('12 Elm Drive', { ...services([match()], { house: [mine] }), area });
  assert.equal(r.source, 'photon'); assert.deepEqual(r.body.features, [mine]);
});
test('a Census match with no house number or no position is dropped', () => {
  assert.equal(fromCensus([{ matchedAddress: 'ELM DR, X, MO, 1', coordinates: { x: 1, y: 2 } }, { matchedAddress: '1 ELM DR, X, MO, 1' }]).length, 0);
  assert.equal(fromCensus(undefined).length, 0);
});

test('"12 Elm Road" when the map has only Elm Drive: the street is found without its last word', async () => {
  const asked = [];
  const fetchFn = async (url) => {
    const u = new URL(String(url)); asked.push(u.searchParams.get('q'));
    if (u.host.includes('census')) return ok({ result: { addressMatches: u.searchParams.get('address').startsWith('12 Elm Drive') ? [match()] : [] } });
    if (u.pathname === '/reverse') return ok({ features: [] });
    return ok({ features: u.searchParams.get('q') === 'Elm' ? [street] : [] });
  };
  const r = await geocode('12 Elm Road', { fetchFn, area });
  assert.equal(r.body.features[0].properties.housenumber, '12');
});

test('a service that refuses once is asked again, and one that never answers is not taken for "no such address" or kept', async () => {
  const kc = (n) => ({ ok: true, status: 200, json: async () => n });
  const street = { features: [{ properties: { type: 'street', name: 'Elm Drive', countrycode: 'US', postcode: '64100' }, geometry: { type: 'Point', coordinates: [-94.6, 39.1] } }] };
  const make = (refusals, censusUp = true) => {
    const asked = new Map();
    return async (url) => {
      const u = String(url), n = (asked.get(u) || 0) + 1; asked.set(u, n);
      if (u.includes('census')) return censusUp ? kc({ result: { addressMatches: [{ matchedAddress: '12 ELM DR, KANSAS CITY, MO, 64100', coordinates: { x: -94.6, y: 39.1 } }] } }) : { ok: false, status: 503 };
      if (u.includes('Elm') && !u.includes('q=12')) return n <= refusals ? { ok: false, status: 503 } : kc(street);
      return kc({ features: [] });
    };
  };
  const near = areaNear('39.1,-94.6');
  assert.equal((await geocode('12 Elm Road', { fetchFn: make(1), area: near })).source, 'census');
  assert.equal(await geocode('12 Elm Road', { fetchFn: make(9), area: near }), null, 'not "nothing by that name"');
  const partial = await geocode('12 Elm Road', { fetchFn: make(0, false), area: near });
  assert.ok(partial.partial && partial.body.features[0].properties.name === 'Elm Drive');
});
