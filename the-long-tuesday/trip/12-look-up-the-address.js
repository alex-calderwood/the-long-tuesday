// Look up a street address (a house number and a street), which the offline index cannot hold.
// Same solution as City Edit: Photon (OpenStreetMap data), asked by a server, never by the phone's browser (Photon refuses those).
// The phone asks this site's own /api/geocode (functions/api/geocode.js), which adds the fixed city box and centre.
// In New York only the typed text is sent. Anywhere else the search has to be told where to look, so `near` goes with it: the player's
// position to a tenth of a degree, about 10 km.
import { search } from './10-find-the-destination.js';
import { tileKey } from '../navigation/20-read-the-tiles.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

export const GEOCODE_URL = '/api/geocode';
const BOX = '-74.26,40.49,-73.69,40.92'; // minLon,minLat,maxLon,maxLat: the five boroughs
const [MIN_LON, MIN_LAT, MAX_LON, MAX_LAT] = BOX.split(',').map(Number);

export const FAR_METERS = 20000; // outside New York, the farthest a destination may be: its map has to be fetched

const inBox = ({ lat, lon }) => lat >= MIN_LAT && lat <= MAX_LAT && lon >= MIN_LON && lon <= MAX_LON;
// Where the player is, when that is off the game's own map; null in New York, or before there is a location.
export const awayFrom = (index, near) => (near && !(index ? index.tiles.includes(tileKey(near.lat, near.lon)) : inBox(near)) ? near : null);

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

// One request. In New York: features inside the box, and inside a tile the game has when it has an index. Away: features near the player.
// null when the service did not answer.
async function features(q, index, away, fetchFn, timeoutMs) {
  const url = `${GEOCODE_URL}?${new URLSearchParams({ q, ...(away ? { near: `${away.lat.toFixed(1)},${away.lon.toFixed(1)}` } : {}) })}`;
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
      if (away) { if (!(distanceMeters(away, { lat, lon }) <= FAR_METERS)) continue; }
      else if (!inBox({ lat, lon })) continue; // the box is only a hint to Photon
      else if (have && !have.has(tileKey(lat, lon))) continue; // across the river, off the map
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
export async function lookUpAddress(query, index, { fetchFn = (...a) => fetch(...a), timeoutMs, limit = 5, near: here = null } = {}) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const away = awayFrom(index, here);
  timeoutMs = timeoutMs ?? (away ? 10000 : 5000); // away, a house number can take the site three questions
  const first = await features(q, index, away, fetchFn, timeoutMs);
  const direct = asResults(first, limit);
  if (direct.length) return direct;
  const m = q.match(/^(\d+(?:-\d+)?)\s+(.+)$/);
  if (!m || m[2].trim().length < 2) return failedIf(first === null, []);
  const house = m[1], fragment = m[2].trim();
  const near = await features(fragment, index, away, fetchFn, timeoutMs);
  const streets = [];
  for (const f of near || []) {
    const s = f.props.street || f.props.name;
    if (s && startsLike(s, fragment) && !streets.includes(s)) streets.push(s);
  }
  const exact = [];
  for (const s of streets.slice(0, 3)) exact.push(...(await features(`${house} ${s}`, index, away, fetchFn, timeoutMs) || []).filter((f) => f.props.housenumber === house));
  return failedIf(first === null && near === null, asResults(exact, limit));
}

// What the destination field shows: addresses first when the text looks like one, then the offline matches.
// The service is asked only for an address, or when the offline index finds nothing.
export async function findDestination(index, query, { near = null, fetchFn, limit = 5, timeoutMs } = {}) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const offline = index && !awayFrom(index, near) ? search(index, q, { near, limit }) : [];
  if (offline.length && !looksLikeAddress(q)) return offline;
  const online = await lookUpAddress(q, index, { fetchFn, limit, timeoutMs, near });
  const out = [...online, ...offline].slice(0, limit);
  if (online.failed && !out.length) out.failed = true; // nothing to show, and the service never answered
  return out;
}
