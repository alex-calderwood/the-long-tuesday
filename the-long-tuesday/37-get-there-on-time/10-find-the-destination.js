// Find the destination offline, from the game's own map tiles: a place, a street, or two cross streets.
// The index is made once at build time (makeSearchIndex) and fetched only when the player opens the setting.
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';
import { CELL, UNIT } from '../35-find-your-way/20-read-the-tiles.js';

// Build time: raw tiles ({ k, s, c, p }) to { tiles, streets: [[name, [tile numbers]]], places: [[name, kind, lat e5, lon e5]] }.
export function makeSearchIndex(rawTiles) {
  const tiles = rawTiles.map((t) => t.k);
  const streets = new Map();
  const places = [];
  rawTiles.forEach((t, ti) => {
    const [y, x] = t.k.split('_').map(Number);
    for (const [name] of t.s) { if (!streets.has(name)) streets.set(name, new Set()); streets.get(name).add(ti); }
    for (const [px, py, kind, name] of t.p) places.push([name, kind, Math.round(y * CELL * UNIT + py), Math.round(x * CELL * UNIT + px)]);
  });
  return { tiles, streets: [...streets].map(([name, set]) => [name, [...set]]), places };
}

const WORDS = { st: 'street', str: 'street', ave: 'avenue', av: 'avenue', w: 'west', e: 'east', n: 'north', s: 'south', blvd: 'boulevard', pl: 'place', sq: 'square', pkwy: 'parkway', rd: 'road', dr: 'drive', ln: 'lane', ct: 'court', ter: 'terrace', hwy: 'highway', bway: 'broadway', mt: 'mount', ft: 'fort', sts: 'streets' };
// Lower case, no punctuation, short forms spelled out, "4th" as "4". "St" before a name is Saint.
export function normalize(text) {
  const words = String(text || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  return words.map((w, i) => {
    if (/^\d+(st|nd|rd|th)$/.test(w)) return w.replace(/\D+$/, '');
    if (w === 'st' && i < words.length - 1 && !/^\d/.test(words[i + 1]) && i === 0) return 'saint';
    return WORDS[w] || w;
  }).join(' ');
}

const matches = (q, name) => { const nw = name.split(' '); return q.split(' ').every((w) => nw.some((x) => x.startsWith(w))); };
const exactness = (q, name) => (name === q ? 0 : name.startsWith(q) ? 1 : 2);

let cache = null;
const prepared = (index) => {
  if (cache && cache.index === index) return cache;
  cache = { index, streets: index.streets.map(([name, t]) => ({ name, n: normalize(name), tiles: t.map((i) => index.tiles[i]) })), places: index.places.map(([name, kind, la, lo]) => ({ name, kind, n: normalize(name), lat: la / UNIT, lon: lo / UNIT })) };
  return cache;
};
const tileMiddle = (k) => { const [y, x] = k.split('_').map(Number); return { lat: (y + 0.5) * CELL, lon: (x + 0.5) * CELL }; };
const streetDist = (s, near) => (near ? Math.min(...s.tiles.map((k) => distanceMeters(near, tileMiddle(k)))) : 0);

// Up to `limit` results: { kind: 'place', name, lat, lon } | { kind: 'street', name, tiles } | { kind: 'corner', name, a, b, tiles }.
export function search(index, query, { near = null, limit = 5 } = {}) {
  const raw = String(query || '').trim();
  if (raw.length < 3) return [];
  const P = prepared(index);
  const parts = raw.split(/\s*&\s*|\s+and\s+|\s+at\s+/i).map(normalize).filter(Boolean);
  if (parts.length === 2) {
    const [a, b] = parts.map((q) => P.streets.filter((s) => matches(q, s.n)));
    const out = [];
    for (const sa of a) for (const sb of b) {
      if (sa.name === sb.name) continue;
      const tiles = sa.tiles.filter((k) => sb.tiles.includes(k));
      if (tiles.length) out.push({ kind: 'corner', name: `${sa.name} & ${sb.name}`, a: sa.name, b: sb.name, tiles, d: Math.min(...tiles.map((k) => (near ? distanceMeters(near, tileMiddle(k)) : 0))), e: exactness(parts[0], sa.n) + exactness(parts[1], sb.n) });
    }
    if (out.length) return out.sort((x, y) => x.e - y.e || x.d - y.d || x.name.localeCompare(y.name)).slice(0, limit).map(({ d, e, ...r }) => r);
  }
  const q = normalize(raw); // also a place whose name has "and" or "at" in it
  if (!q) return [];
  const places = P.places.filter((p) => matches(q, p.n)).map((p) => ({ r: { kind: 'place', name: p.name, placeKind: p.kind, lat: p.lat, lon: p.lon }, e: exactness(q, p.n), d: near ? distanceMeters(near, p) : 0 }));
  const streets = P.streets.filter((s) => matches(q, s.n)).map((s) => ({ r: { kind: 'street', name: s.name, tiles: s.tiles }, e: exactness(q, s.n), d: streetDist(s, near) }));
  return [...places, ...streets].sort((x, y) => x.e - y.e || x.d - y.d || x.r.name.localeCompare(y.r.name)).slice(0, limit).map((x) => x.r);
}

// The corners of streets a and b in decoded tiles, nearest to `near` first: [{ name, lat, lon }].
export function cornersOf(data, a, b, near = null) {
  const out = data.corners.filter((c) => c.names.includes(a) && c.names.includes(b)).map((c) => ({ name: `${a} & ${b}`, lat: c.lat, lon: c.lon }));
  return near ? out.sort((x, y) => distanceMeters(near, x) - distanceMeters(near, y)) : out;
}

// The point on a street nearest to `near`: { name, lat, lon }, or null.
export function nearestOnStreet(data, name, near) {
  let best = null, bd = Infinity;
  for (const s of data.streets) if (s.name === name) for (const [lat, lon] of s.points) { const d = distanceMeters(near, { lat, lon }); if (d < bd) { bd = d; best = { name, lat, lon }; } }
  return best;
}
