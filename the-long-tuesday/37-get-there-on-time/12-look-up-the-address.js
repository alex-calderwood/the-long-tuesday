// Look up a street address (a house number and a street), which the offline index cannot hold.
// Same solution as City Edit: Photon (OpenStreetMap data), asked by a server, never by the phone's browser (Photon refuses those).
// The phone asks this site's own /api/geocode (functions/api/geocode.js), which adds the fixed city box and centre.
// Only the typed address text is sent; never the player's position.
import { search } from './10-find-the-destination.js';
import { tileKey } from '../35-find-your-way/20-read-the-tiles.js';

export const GEOCODE_URL = '/api/geocode';
const BOX = '-74.26,40.49,-73.69,40.92'; // minLon,minLat,maxLon,maxLat: the five boroughs
const [MIN_LON, MIN_LAT, MAX_LON, MAX_LAT] = BOX.split(',').map(Number);

// A house number up front, then a street: "490 Riverside Drive", "186-12 Midland Pkwy".
export const looksLikeAddress = (q) => /^\s*\d+(-\d+)?\s+.*[a-z]/i.test(String(q || ''));

// "490 Riverside Drive, Morningside Heights": a name when the place has one, house and street on one line, one place name.
export function composeAddress({ props }) {
  const { name, street, housenumber: house } = props || {};
  const parts = [];
  if (name && name !== street) parts.push(name);
  if (house && street) parts.push(`${house} ${street}`);
  else if (street) parts.push(street);
  else if (!parts.length && name) parts.push(name);
  const locality = props && (props.locality || props.district || props.city);
  if (locality && !parts.includes(locality)) parts.push(locality);
  return parts.join(', ');
}

const startsLike = (text, fragment) => { const head = fragment.toLowerCase().split(/\s+/)[0]; return (String(text).toLowerCase().match(/[a-z0-9]+/g) || []).some((w) => w.startsWith(head)); };

// One request. Features inside the box, and inside a tile the game has when it has an index; null when the service did not answer.
async function features(q, index, fetchFn, timeoutMs) {
  const url = `${GEOCODE_URL}?${new URLSearchParams({ q })}`;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const res = await fetchFn(url, ctl ? { signal: ctl.signal } : undefined);
    if (!res || !res.ok) return null;
    const have = index ? new Set(index.tiles) : null;
    const out = [];
    for (const f of (await res.json()).features || []) {
      const c = f.geometry && f.geometry.coordinates;
      if (!c || c.length < 2) continue;
      const lon = Number(c[0]), lat = Number(c[1]);
      if (!(lat >= MIN_LAT && lat <= MAX_LAT && lon >= MIN_LON && lon <= MAX_LON)) continue; // the box is only a hint to Photon
      if (have && !have.has(tileKey(lat, lon))) continue; // across the river, off the map
      out.push({ lat, lon, props: f.properties || {} });
    }
    return out;
  } catch { return null; } finally { if (timer) clearTimeout(timer); }
}

// An empty list that is empty because the service did not answer says so (.failed), so the screen can tell it from "no such address".
const failedIf = (failed, list) => { if (failed) list.failed = true; return list; };

const asResults = (feats, limit) => {
  const seen = new Set(), out = [];
  for (const f of feats || []) {
    const name = composeAddress(f);
    if (!name || seen.has(name)) continue;
    seen.add(name); out.push({ kind: 'address', name, lat: f.lat, lon: f.lon });
  }
  return out.slice(0, limit);
};

// Up to `limit` results: { kind: 'address', name, lat, lon }. "490 Riv" finds the street from "Riv", then asks again with 490.
export async function lookUpAddress(query, index, { fetchFn = (...a) => fetch(...a), timeoutMs = 5000, limit = 5 } = {}) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const first = await features(q, index, fetchFn, timeoutMs);
  const direct = asResults(first, limit);
  if (direct.length) return direct;
  const m = q.match(/^(\d+(?:-\d+)?)\s+(.+)$/);
  if (!m || m[2].trim().length < 2) return failedIf(first === null, []);
  const house = m[1], fragment = m[2].trim();
  const near = await features(fragment, index, fetchFn, timeoutMs);
  const streets = [];
  for (const f of near || []) {
    const s = f.props.street || f.props.name;
    if (s && startsLike(s, fragment) && !streets.includes(s)) streets.push(s);
  }
  const exact = [];
  for (const s of streets.slice(0, 3)) exact.push(...(await features(`${house} ${s}`, index, fetchFn, timeoutMs)).filter((f) => f.props.housenumber === house));
  return failedIf(first === null && near === null, asResults(exact, limit));
}

// What the destination field shows: addresses first when the text looks like one, then the offline matches.
// The service is asked only for an address, or when the offline index finds nothing.
export async function findDestination(index, query, { near = null, fetchFn, limit = 5, timeoutMs } = {}) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const offline = index ? search(index, q, { near, limit }) : [];
  if (offline.length && !looksLikeAddress(q)) return offline;
  const online = await lookUpAddress(q, index, { fetchFn, limit, timeoutMs });
  const out = [...online, ...offline].slice(0, limit);
  if (online.failed && !out.length) out.failed = true; // nothing to show, and the service never answered
  return out;
}
