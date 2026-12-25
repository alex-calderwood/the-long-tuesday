// The game's own address lookup, run by Cloudflare Pages next to the pages. A phone asks this site; this site asks Photon
// (OpenStreetMap data) from the server with a User-Agent that names the game, and falls back to Nominatim when Photon fails.
// Photon refuses browsers on other origins (403 with no CORS header, 2026-12-20), which is why the page cannot call it itself.
// Only the typed text leaves the phone, to this site; the fixed box and city centre are added here. Answers are kept a day.
const PHOTON = 'https://photon.komoot.io/api/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const BOX = '-74.26,40.49,-73.69,40.92'; // minLon,minLat,maxLon,maxLat: the five boroughs
const [MIN_LON, MIN_LAT, MAX_LON, MAX_LAT] = BOX.split(',').map(Number);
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
      properties: { name, housenumber: a.house_number, street: street || undefined, locality: a.suburb || a.neighbourhood, district: a.borough || a.city_district, city: a.city || 'New York' },
      geometry: { type: 'Point', coordinates: [Number(r.lon), Number(r.lat)] },
    };
  }).filter((f) => Number.isFinite(f.geometry.coordinates[0]) && Number.isFinite(f.geometry.coordinates[1])),
});

const clean = (q) => String(q || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();

async function ask(fetchFn, url, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { signal: ctl.signal, headers: { 'user-agent': UA, accept: 'application/json' } });
    if (!res || !res.ok) return null;
    return await res.json();
  } catch { return null; } finally { clearTimeout(timer); }
}

// Returns { body, source } or null when neither service answered. An empty feature list is an answer, not a failure.
export async function geocode(q, { fetchFn = (...a) => fetch(...a), timeoutMs = 4500 } = {}) {
  const photon = await ask(fetchFn, `${PHOTON}?${new URLSearchParams({ q, limit: '10', bbox: BOX, lat: '40.7128', lon: '-74.006' })}`, timeoutMs);
  if (photon && Array.isArray(photon.features)) return { body: photon, source: 'photon' };
  const rows = await ask(fetchFn, `${NOMINATIM}?${new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '10', viewbox: `${MIN_LON},${MAX_LAT},${MAX_LON},${MIN_LAT}`, bounded: '1', countrycodes: 'us' })}`, timeoutMs);
  if (Array.isArray(rows)) return { body: fromNominatim(rows), source: 'nominatim' };
  return null;
}

const json = (obj, status, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra } });

export async function onRequestGet({ request, waitUntil, deps = {} }) {
  const q = clean(new URL(request.url).searchParams.get('q'));
  if (q.length < 3 || q.length > 100) return json({ error: 'q must be 3 to 100 characters' }, 400);
  const cache = deps.cache || (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(`${new URL(request.url).origin}/api/geocode?q=${encodeURIComponent(q.toLowerCase())}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const got = await geocode(q, deps);
  if (!got) return json({ error: 'unavailable' }, 502, { 'cache-control': 'no-store' });
  const res = json(got.body, 200, { 'cache-control': `public, max-age=${DAY}`, 'x-geocoder': got.source });
  if (cache) { const put = cache.put(key, res.clone()); if (waitUntil) waitUntil(put); else await put; }
  return res;
}
