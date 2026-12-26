// Look up a street address (a house number and a street), which the offline index cannot hold.
// Same solution as City Edit: Photon (OpenStreetMap data), asked by a server, never by the phone's browser (Photon refuses those).
// The phone asks this site's own /api/geocode (functions/api/geocode.js). `near` goes with the typed text: the player's position to a tenth
// of a degree, about 10 km. Before there is a position the whole world is searched: no city is ever assumed.
import { search } from './10-find-the-destination.js';
import { placeKind } from '../navigation/25-cut-the-map.js';
import { tileKey } from '../navigation/20-read-the-tiles.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

export const GEOCODE_URL = '/api/geocode';
export const FAR_METERS = 20000; // the farthest a destination may be: farther than anybody walks for this

// Is this spot on the map the game carries with it (New York)? Only there can the offline index answer.
export const onOwnMap = (index, at) => !!(index && at && index.tiles.includes(tileKey(at.lat, at.lon)));

// A house number up front, then a street: "490 Riverside Drive", "186-12 Midland Pkwy".
export const looksLikeAddress = (q) => /^\s*\d+(-\d+)?\s+.*[a-z]/i.test(String(q || ''));
// Too little typed to ask anybody about: under three characters, or a house number with less than three letters of its street.
export const stillTyping = (q) => { const t = String(q || '').trim(); return t.length < 3 || /^\d[\d-]*(\s+\S{0,2})?$/.test(t); };

// "490 Riverside Drive, Morningside Heights": a name when the place has one, house and street on one line, one place name.
export function composeAddress({ props }) {
  const { name, street, housenumber: house } = props || {};
  const parts = [];
  if (name && name !== street) parts.push(name);
  if (house && street) parts.push(`${house} ${street}`);
  else if (street) parts.push(street);
  else if (!parts.length && name) parts.push(name);
  const locality = props && (props.locality || props.district || props.city || props.county);
  if (locality && !parts.includes(locality)) parts.push(locality);
  return parts.join(', ');
}

const startsLike = (text, fragment) => { const head = fragment.toLowerCase().split(/\s+/)[0]; return (String(text).toLowerCase().match(/[a-z0-9]+/g) || []).some((w) => w.startsWith(head)); };

// One request: the features near the player, and on the game's own map only those the map holds. null when the service did not answer.
// signal: the player typed on, so nobody is waiting for this any more.
async function features(q, index, here, fetchFn, timeoutMs, signal) {
  if (signal && signal.aborted) return null;
  const url = `${GEOCODE_URL}?${new URLSearchParams({ q, ...(here ? { near: `${here.lat.toFixed(1)},${here.lon.toFixed(1)}` } : {}) })}`;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  if (ctl && signal) signal.addEventListener('abort', () => ctl.abort(), { once: true });
  try {
    const res = await fetchFn(url, ctl ? { signal: ctl.signal } : undefined);
    if (!res || !res.ok) return null;
    const have = onOwnMap(index, here) ? new Set(index.tiles) : null;
    const out = [];
    for (const f of (await res.json()).features || []) {
      const c = f.geometry && f.geometry.coordinates;
      if (!c || c.length < 2) continue;
      const lon = Number(c[0]), lat = Number(c[1]);
      if (here && !(distanceMeters(here, { lat, lon }) <= FAR_METERS)) continue; // the box is only a hint to the service
      if (have && !have.has(tileKey(lat, lon))) continue; // across the river, off the map
      out.push({ lat, lon, props: f.properties || {} });
    }
    return out;
  } catch { return null; } finally { if (timer) clearTimeout(timer); }
}

// An empty list that is empty because the service did not answer says so (.failed), so the screen can tell it from "no such address".
// .busy: it did not answer because a lot has been looked up (429).
const failedIf = (failed, list, busy) => { if (failed || busy) list.failed = true; if (busy) list.busy = true; return list; };

const asResults = (feats, limit) => {
  const seen = new Set(), out = [];
  for (const f of feats || []) {
    const name = composeAddress(f);
    if (!name || seen.has(name)) continue;
    const { name: own, osm_key: key, osm_value: value } = f.props, is = placeKind({ name: own, [key]: value });
    seen.add(name); out.push({ kind: 'address', name, lat: f.lat, lon: f.lon, ...(is ? { placeKind: is } : {}) });
  }
  return out.slice(0, limit);
};

// Up to `limit` results: { kind: 'address', name, lat, lon }. "490 Riv" finds the street from "Riv", then asks again with 490.
export async function lookUpAddress(query, index, { fetchFn = (...a) => fetch(...a), timeoutMs = 15000, limit = 5, near: here = null, signal } = {}) {
  const q = String(query || '').trim();
  if (stillTyping(q)) return [];
  let busy = false;
  const watched = async (...a) => { const res = await fetchFn(...a); if (res && res.status === 429) busy = true; return res; };
  const ask = (words) => features(words, index, here, watched, timeoutMs, signal);
  const first = await ask(q);
  const direct = asResults(first, limit);
  if (direct.length) return direct;
  const m = q.match(/^(\d+(?:-\d+)?)\s+(.+)$/);
  if (!m || first === null) return failedIf(first === null, [], busy);
  const house = m[1], fragment = m[2].trim();
  const near = await ask(fragment);
  const streets = [];
  for (const f of near || []) {
    const s = f.props.street || f.props.name;
    if (s && startsLike(s, fragment) && !streets.includes(s)) streets.push(s);
  }
  const exact = [];
  for (const s of streets.slice(0, 3)) exact.push(...(await ask(`${house} ${s}`) || []).filter((f) => f.props.housenumber === house));
  return failedIf(near === null, asResults(exact, limit), busy);
}

// What the destination field shows: addresses first when the text looks like one, then the offline matches.
// The service is asked only for an address, or when the offline index finds nothing.
export async function findDestination(index, query, { near = null, fetchFn, limit = 5, timeoutMs, signal } = {}) {
  const q = String(query || '').trim();
  if (stillTyping(q)) return [];
  const offline = onOwnMap(index, near) ? search(index, q, { near, limit }) : [];
  if (offline.length && !looksLikeAddress(q)) return offline;
  const online = await lookUpAddress(q, index, { fetchFn, limit, timeoutMs, near, signal });
  const out = [...online, ...offline].slice(0, limit);
  if (!out.length) failedIf(online.failed, out, online.busy); // nothing to show, and the service never answered
  return out;
}
