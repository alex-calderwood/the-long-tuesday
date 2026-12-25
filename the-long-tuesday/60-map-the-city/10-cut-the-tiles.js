// Cuts a New York City extract of OpenStreetMap into small static tiles of named streets, street corners and
// target places, so the phone needs no live map service, no key and no rate limit. Run it by hand, rarely:
//   npm run tiles -- streets.geojsonseq places.geojsonseq        (see README for the osmium steps that make them)
// Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).
import { createReadStream, writeFileSync, mkdirSync, rmSync, statSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PLACE_KINDS } from '../20-check-the-story/20-find-the-gaps.js';

export const CELL = 0.01; // degrees: about 1.1 km north to south, 0.85 km east to west
export const UNIT = 1e5;  // tile coordinates are whole units of 0.00001 degrees (about 1 m) from the tile's south-west corner

export const STREET_TYPES = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian', 'primary_link', 'secondary_link', 'tertiary_link']);

export const cellKey = (lat, lon) => `${Math.floor(lat / CELL + 1e-9)}_${Math.floor(lon / CELL + 1e-9)}`;
const cellOrigin = (key) => { const [y, x] = key.split('_').map(Number); return { lat: y * CELL, lon: x * CELL }; };

// Which kind of target a tagged thing is, or null. Only things with a name can be a target.
export function placeKind(p) {
  if (!p || !p.name) return null;
  if (['park', 'garden', 'playground'].includes(p.leisure)) return 'green';
  if (p.railway === 'station' || p.station === 'subway' || p.public_transport === 'station') return 'transit';
  if (p.amenity === 'library') return 'books';
  if (['museum', 'gallery', 'artwork'].includes(p.tourism) || p.amenity === 'theatre') return 'art';
  if (p.amenity === 'place_of_worship') return 'faith';
  if (p.amenity === 'cafe') return 'food';
  if (['townhall', 'post_office', 'courthouse', 'fire_station'].includes(p.amenity)) return 'civic';
  if (p.place === 'square' || p.amenity === 'marketplace') return 'square';
  if (p.natural === 'water' || ['pier', 'lighthouse'].includes(p.man_made)) return 'water';
  return null;
}

export const streetName = (p) => (p && p.name && STREET_TYPES.has(p.highway) ? String(p.name) : null);

// Douglas-Peucker on [lon, lat] points, in meters, never dropping a point whose key is in `keep`.
export function simplify(points, tolMeters, keep = new Set()) {
  if (points.length <= 2) return points;
  const k = Math.cos((points[0][1] * Math.PI) / 180) * 111320;
  const m = (p) => [p[0] * k, p[1] * 110574];
  const flags = new Array(points.length).fill(false);
  flags[0] = flags[points.length - 1] = true;
  points.forEach((p, i) => { if (keep.has(`${p[0]},${p[1]}`)) flags[i] = true; });
  const dist = (p, a, b) => {
    const [px, py] = m(p), [ax, ay] = m(a), [bx, by] = m(b);
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let worst = -1, at = -1;
    for (let i = s + 1; i < e; i++) { const d = dist(points[i], points[s], points[e]); if (d > worst) { worst = d; at = i; } }
    if (at >= 0 && worst > tolMeters) { flags[at] = true; stack.push([s, at], [at, e]); }
    // points the caller wants kept split the run too
    else for (let i = s + 1; i < e; i++) if (flags[i]) { stack.push([s, i], [i, e]); break; }
  }
  return points.filter((_, i) => flags[i]);
}

// Splits a line wherever it crosses a cell boundary, so each piece lies in one cell. [lon, lat] points in and out.
export function clipToCells(points) {
  const pieces = [];
  let cur = null;
  const add = (key, p) => {
    if (!cur || cur.key !== key) { cur = { key, points: [] }; pieces.push(cur); }
    cur.points.push(p);
  };
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const ts = [0, 1];
    for (const [ai, bi] of [[a[0], b[0]], [a[1], b[1]]]) {
      if (ai === bi) continue;
      const lo = Math.min(ai, bi), hi = Math.max(ai, bi);
      for (let g = Math.floor(lo / CELL + 1e-9) + 1; g * CELL < hi - 1e-12; g++) ts.push((g * CELL - ai) / (bi - ai));
    }
    ts.sort((x, y) => x - y);
    for (let j = 0; j < ts.length - 1; j++) {
      if (ts[j + 1] - ts[j] < 1e-12) continue;
      const mid = (ts[j] + ts[j + 1]) / 2;
      const key = cellKey(a[1] + (b[1] - a[1]) * mid, a[0] + (b[0] - a[0]) * mid);
      const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (!cur || cur.key !== key) { cur = null; add(key, at(ts[j])); } 
      add(key, at(ts[j + 1]));
    }
  }
  return pieces;
}

const bboxOf = (ring) => ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
function inside(pt, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// A point you can walk to for an area: its middle if the middle is inside it, otherwise a point on its edge.
export function anchorOf(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += f; cx += (ring[j][0] + ring[i][0]) * f; cy += (ring[j][1] + ring[i][1]) * f;
  }
  if (a !== 0) { const c = [cx / (3 * a), cy / (3 * a)]; if (inside(c, ring)) return c; }
  return ring[0];
}

// One GeoJSON place feature to { kind, name, lon, lat } or null.
export function placeFrom(f) {
  const kind = placeKind(f.properties);
  if (!kind) return null;
  const g = f.geometry;
  if (!g) return null;
  let at;
  if (g.type === 'Point') at = g.coordinates;
  else {
    const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]) : [];
    if (!rings.length) return null;
    const area = (r) => { const b = bboxOf(r); return (b[2] - b[0]) * (b[3] - b[1]); };
    const ring = rings.reduce((best, r) => (area(r) > area(best) ? r : best));
    const b = bboxOf(ring);
    if (kind === 'water' && Math.max(b[2] - b[0], b[3] - b[1]) > 0.01) return null; // a river's middle is not somewhere you can go
    at = anchorOf(ring);
  }
  return { kind, name: String(f.properties.name), lon: at[0], lat: at[1] };
}

const metersApart = (a, b) => Math.hypot((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180) * 111320, (a.lat - b.lat) * 110574);

// streets: GeoJSON LineString features. places: GeoJSON features. Returns Map of cell key to { s, c, p } in real degrees.
export function cutTiles(streets, places) {
  const lines = [];
  const namesAt = new Map();
  for (const f of streets) {
    const name = streetName(f.properties);
    if (!name || !f.geometry || f.geometry.type !== 'LineString') continue;
    const pts = f.geometry.coordinates.map((c) => [c[0], c[1]]);
    lines.push({ name, pts });
    for (const p of pts) { const k = `${p[0]},${p[1]}`; (namesAt.get(k) || namesAt.set(k, new Set()).get(k)).add(name); }
  }
  const corners = new Set();
  for (const [k, names] of namesAt) if (names.size >= 2) corners.add(k);

  const tiles = new Map();
  const tile = (key) => tiles.get(key) || tiles.set(key, { s: [], c: [], p: [] }).get(key);

  for (const { name, pts } of lines) {
    for (const piece of clipToCells(simplify(pts, 2, corners))) if (piece.points.length > 1) tile(piece.key).s.push({ name, points: piece.points });
  }
  const seenCorner = [];
  for (const k of corners) {
    const [lon, lat] = k.split(',').map(Number);
    const [a, b] = [...namesAt.get(k)].sort();
    const here = { lon, lat };
    if (seenCorner.some((c) => c.a === a && c.b === b && metersApart(c, here) < 60)) continue;
    seenCorner.push({ a, b, lon, lat });
    tile(cellKey(lat, lon)).c.push({ lon, lat, names: [a, b] });
  }
  const seenPlace = [];
  for (const f of places) {
    const p = placeFrom(f);
    if (!p) continue;
    if (seenPlace.some((q) => q.name === p.name && q.kind === p.kind && metersApart(q, p) < 100)) continue;
    seenPlace.push(p);
    tile(cellKey(p.lat, p.lon)).p.push(p);
  }
  return tiles;
}

// The tile as the phone reads it: whole numbers from the tile's corner, lines as first point then steps.
export function encodeTile(key, t) {
  const o = cellOrigin(key);
  const xy = (lon, lat) => [Math.round((lon - o.lon) * UNIT), Math.round((lat - o.lat) * UNIT)];
  return {
    k: key,
    s: t.s.map((l) => {
      const flat = [];
      let px = 0, py = 0;
      l.points.forEach((p, i) => { const [x, y] = xy(p[0], p[1]); flat.push(i ? x - px : x, i ? y - py : y); px = x; py = y; });
      return [l.name, flat];
    }),
    c: t.c.map((c) => [...xy(c.lon, c.lat), c.names[0], c.names[1]]),
    p: t.p.map((p) => [...xy(p.lon, p.lat), p.kind, p.name]),
  };
}

async function* features(file) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) { const s = line.replace(/^\u001e/, '').trim(); if (s) yield JSON.parse(s); }
}
const collect = async (file) => { const out = []; for await (const f of features(file)) out.push(f); return out; };

export async function writeTiles(streetsFile, placesFile, outDir, note = {}) {
  const tiles = cutTiles(await collect(streetsFile), await collect(placesFile));
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  let bytes = 0;
  const index = [];
  for (const [key, t] of tiles) {
    if (!t.s.length && !t.p.length) continue;
    const text = JSON.stringify(encodeTile(key, t));
    writeFileSync(join(outDir, `${key}.json`), text);
    bytes += text.length;
    index.push(key);
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify({ cell: CELL, unit: UNIT, kinds: PLACE_KINDS, tiles: index, ...note }));
  return { tiles: index.length, bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [streets, places] = process.argv.slice(2);
  if (!streets || !places) { console.error('usage: npm run tiles -- streets.geojsonseq places.geojsonseq'); process.exit(2); }
  const out = join(dirname(fileURLToPath(import.meta.url)), 'tiles');
  const r = await writeTiles(streets, places, out, { source: 'Geofabrik New York extract (OpenStreetMap), cut to New York City', licence: 'ODbL', credit: '© OpenStreetMap contributors', cut: new Date().toISOString().slice(0, 10) });
  const gz = readdirSync(out).reduce((n, f) => n + statSync(join(out, f)).size, 0);
  console.log(`${r.tiles} tiles, ${(r.bytes / 1e6).toFixed(1)} MB of JSON (${(gz / 1e6).toFixed(1)} MB on disk), in ${out}`);
}
