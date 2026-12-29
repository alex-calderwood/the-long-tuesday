// The game's own address lookup, run by Cloudflare Pages next to the pages. A phone asks this site; this site asks Photon
// (OpenStreetMap data) from the server with a User-Agent that names the game, and falls back to Nominatim when Photon fails.
// Photon refuses browsers on other origins (403 with no CORS header, 2026-12-20), which is why the page cannot call it itself.
// The page adds `near`, where the player is to a tenth of a degree (about 10 km), and the box is drawn around that. Without it the whole
// world is searched: no city is assumed. OpenStreetMap lacks many house numbers outside cities, so one it does not have is looked up with
// the US Census Bureau (free, no key, the United States only). Answers are kept a day. A lookup
// that is not kept yet counts toward a limit (../count-lookups.js); past it the answer is 429.
import { overLimit } from '../count-lookups.js';

const PHOTON = 'https://photon.komoot.io/api/';
const PHOTON_REVERSE = 'https://photon.komoot.io/reverse';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const CENSUS = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress';
const UA = 'running-story-address-lookup/1.0 (+https://running-story.pages.dev)';
const DAY = 86400;

// Nominatim answers an address as flat fields; hand it back in Photon's shape so the page has one thing to read.
export const fromNominatim = (rows) => ({
  type: 'FeatureCollection',
  features: (Array.isArray(rows) ? rows : []).map((r) => {
    const a = r.address || {};
    const street = a.road || a.pedestrian || a.footway || '';
    const name = r.name && r.name !== street ? r.name : undefined;
    return {
      type: 'Feature',
      properties: { name, housenumber: a.house_number, street: street || undefined, locality: a.suburb || a.neighbourhood, district: a.borough || a.city_district, city: a.city || a.town || a.village },
      geometry: { type: 'Point', coordinates: [Number(r.lon), Number(r.lat)] },
    };
  }).filter((f) => Number.isFinite(f.geometry.coordinates[0]) && Number.isFinite(f.geometry.coordinates[1])),
});

const clean = (q) => String(q || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();

// null when it did not answer. These services are free and shared, and now and then refuse one request, so a refusal is asked once more.
async function ask(fetchFn, url, timeoutMs, again = true) {
  const answer = await askOnce(fetchFn, url, timeoutMs);
  if (answer !== REFUSED) return answer;
  if (!again) return null;
  await new Promise((r) => setTimeout(r, 250));
  return ask(fetchFn, url, timeoutMs, false);
}
const REFUSED = Symbol('refused');
async function askOnce(fetchFn, url, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { signal: ctl.signal, headers: { 'user-agent': UA, accept: 'application/json' } });
    if (!res) return null;
    if (res.status === 429 || res.status >= 500) return REFUSED;
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; } finally { clearTimeout(timer); }
}

// "41.9,-87.6" to the box to look in, null when there is no `near`, undefined when it is not a place. Rounded here too.
export function areaNear(near) {
  if (near === null || near === undefined) return null;
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(near);
  if (!m) return undefined;
  const lat = Math.round(Number(m[1]) * 10) / 10, lon = Math.round(Number(m[2]) * 10) / 10;
  if (Math.abs(lat) > 85 || Math.abs(lon) > 180) return undefined;
  const up = 0.3, across = up / Math.cos((lat * Math.PI) / 180); // about 33 km each way
  return { box: [lon - across, lat - up, lon + across, lat + up].map((n) => Number(n.toFixed(2))), lat: String(lat), lon: String(lon) };
}

// "HAMILTON" to "Hamilton", "5TH" to "5th".
const titleCase = (s) => String(s || '').toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, before, c) => before + c.toUpperCase());

// Census matches, { matchedAddress: "424 ARROW HILL DR, HAMILTON, MT, 59840", coordinates: { x, y } }, in Photon's shape.
export const fromCensus = (matches) => (Array.isArray(matches) ? matches : []).map((m) => {
  const [line, city, state, postcode] = String(m.matchedAddress || '').split(',').map((x) => x.trim());
  const at = /^(\d+\S*)\s+(.+)$/.exec(line);
  const c = m.coordinates || {};
  if (!at || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
  return { type: 'Feature', properties: { housenumber: at[1], street: titleCase(at[2]), city: titleCase(city), state, postcode }, geometry: { type: 'Point', coordinates: [c.x, c.y] } };
}).filter(Boolean);

const featuresOf = (answer) => (answer && Array.isArray(answer.features) ? answer.features : []);
const HOUSE = /^(\d+)\s+(.*[a-z].*)$/i;
// "Hill Road" when it is Hill Drive: the kind of street is the part people get wrong.
const KIND_OF_STREET = /\s+(road|rd|drive|dr|street|st|avenue|ave|lane|ln|court|ct|place|pl|way|circle|cir|boulevard|blvd|trail|trl|terrace|ter|loop)\.?$/i;

// A house number OpenStreetMap does not have. The Census needs a zip code or a city, so the zip comes from what was typed, from the
// street, or from the area. With no match, the street itself is still an answer.
async function houseNumber(house, rest, { box, lat, lon }, fetchFn, timeoutMs) {
  const street = rest.split(',')[0].trim();
  const bare = street.replace(KIND_OF_STREET, '');
  let failed = false; // a service that did not answer is not the same as an address that does not exist
  const heard = (answer) => { if (answer === null) failed = true; return answer; };
  const streetsCalled = async (q) => featuresOf(heard(await ask(fetchFn, `${PHOTON}?${new URLSearchParams({ q, limit: '10', bbox: box.join(','), lat, lon })}`, timeoutMs)))
    .filter((f) => f.properties && f.properties.type === 'street' && String(f.properties.name || '').toLowerCase().includes(bare.toLowerCase()));
  const [exactly, around] = await Promise.all([streetsCalled(street), ask(fetchFn, `${PHOTON_REVERSE}?${new URLSearchParams({ lat, lon, limit: '1' })}`, timeoutMs)]);
  const named = exactly.length || bare === street ? exactly : await streetsCalled(bare);
  const typed = /\b\d{5}\b/.exec(rest);
  const american = [...named, ...featuresOf(around)].map((f) => f.properties).filter((p) => p && p.countrycode === 'US');
  const zips = [...new Set([typed && typed[0], ...american.map((p) => p.postcode)].filter(Boolean))].slice(0, 2);
  const real = named.length ? named[0].properties.name : street; // the street as the map spells it
  const asked = american.length || typed ? zips.map((zip) => `${house} ${real}, ${zip}`).concat(zips.length ? [] : [`${house} ${rest}`]) : [];
  const answers = await Promise.all([...new Set(asked)].map(async (address) => heard(await ask(fetchFn, `${CENSUS}?${new URLSearchParams({ address, benchmark: 'Public_AR_Current', format: 'json' })}`, timeoutMs))));
  const inside = ({ geometry: { coordinates: [x, y] } }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
  const seen = new Set();
  const exact = answers.flatMap((a) => fromCensus(a && a.result && a.result.addressMatches)).filter(inside)
    .filter((f) => { const k = f.geometry.coordinates.join(); return !seen.has(k) && seen.add(k); });
  return { exact, streets: named, failed: failed && !exact.length };
}

// Returns { body, source } or null when no service answered. An empty feature list is an answer, not a failure.
export async function geocode(q, { fetchFn = (...a) => fetch(...a), timeoutMs = 4500, area = null } = {}) {
  const house = area && HOUSE.exec(q);
  if (!house) return askOpenStreetMap(q, { fetchFn, timeoutMs, area });
  // One after the other: most numbers in a city need only the first, and these are free services that everybody shares.
  const osm = await askOpenStreetMap(q, { fetchFn, timeoutMs, area });
  const found = featuresOf(osm && osm.body);
  const typed = house[2].toLowerCase().split(' ')[0];
  if (found.some((f) => f.properties && f.properties.housenumber === house[1] && String(f.properties.street || '').toLowerCase().includes(typed))) return osm;
  const more = await houseNumber(house[1], house[2], area, fetchFn, timeoutMs);
  if ((!osm || more.failed) && !more.exact.length && !more.streets.length && !found.length) return null;
  return { body: { type: 'FeatureCollection', features: [...more.exact, ...more.streets, ...found] }, source: more.exact.length ? 'census' : osm ? osm.source : 'photon', partial: more.failed };
}

async function askOpenStreetMap(q, { fetchFn, timeoutMs, area }) {
  const photon = await ask(fetchFn, `${PHOTON}?${new URLSearchParams({ q, limit: '10', ...(area ? { bbox: area.box.join(','), lat: area.lat, lon: area.lon } : {}) })}`, timeoutMs);
  if (photon && Array.isArray(photon.features)) return { body: photon, source: 'photon' };
  const rows = await ask(fetchFn, `${NOMINATIM}?${new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '10', ...(area ? { viewbox: `${area.box[0]},${area.box[3]},${area.box[2]},${area.box[1]}`, bounded: '1' } : {}) })}`, timeoutMs);
  if (Array.isArray(rows)) return { body: fromNominatim(rows), source: 'nominatim' };
  return null;
}

const json = (obj, status, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });

export async function onRequestGet({ request, waitUntil, deps = {} }) {
  const q = clean(new URL(request.url).searchParams.get('q'));
  if (q.length < 3 || q.length > 100) return json({ error: 'q must be 3 to 100 characters' }, 400);
  const area = areaNear(new URL(request.url).searchParams.get('near'));
  if (area === undefined) return json({ error: 'near must be lat,lon' }, 400);
  const cache = deps.cache || (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(`${new URL(request.url).origin}/api/geocode?q=${encodeURIComponent(q.toLowerCase())}${area ? `&near=${area.lat},${area.lon}` : ''}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const no = await overLimit('geocode', { request, waitUntil, deps });
  if (no) return no;
  const got = await geocode(q, { ...deps, area });
  if (!got) return json({ error: 'unavailable' }, 502, { 'cache-control': 'no-store' });
  const res = json(got.body, 200, { 'cache-control': got.partial ? 'no-store' : `public, max-age=${DAY}`, 'x-geocoder': got.source });
  if (cache && !got.partial) { const put = cache.put(key, res.clone()); if (waitUntil) waitUntil(put); else await put; }
  return res;
}
