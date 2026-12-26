// Reads the map tiles (map) and says where you are. Pure: give it the tile JSON.
import { distanceMeters } from './10-measure-the-ground.js';

export const CELL = 0.01;
export const UNIT = 1e5;
export const tileKey = (lat, lon) => `${Math.floor(lat / CELL + 1e-9)}_${Math.floor(lon / CELL + 1e-9)}`;
export const tileUrl = (key, base = './map/') => `${base}${key}.json`;

// The tile you are in and the eight around it, so a target a few blocks away is never off the edge.
export function neighborKeys(lat, lon) {
  const [y, x] = tileKey(lat, lon).split('_').map(Number);
  const keys = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) keys.push(`${y + dy}_${x + dx}`);
  return keys;
}

// The tile keys in the box around some points, widened by padMeters on every side.
export function tilesInBox(points, padMeters = 0) {
  const lats = points.map((p) => p.lat), lons = points.map((p) => p.lon);
  const dLat = padMeters / 110574;
  const dLon = padMeters / (111320 * Math.cos((lats[0] * Math.PI) / 180));
  const [y0, x0] = tileKey(Math.min(...lats) - dLat, Math.min(...lons) - dLon).split('_').map(Number);
  const [y1, x1] = tileKey(Math.max(...lats) + dLat, Math.max(...lons) + dLon).split('_').map(Number);
  const keys = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) keys.push(`${y}_${x}`);
  return keys;
}

export function decodeTile(t) {
  const [y, x] = t.k.split('_').map(Number);
  const at = (px, py) => [y * CELL + py / UNIT, x * CELL + px / UNIT]; // [lat, lon]
  return {
    streets: t.s.map(([name, flat, mark]) => {
      const points = [];
      let px = 0, py = 0;
      for (let i = 0; i < flat.length; i += 2) { px = i ? px + flat[i] : flat[i]; py = i ? py + flat[i + 1] : flat[i + 1]; points.push(at(px, py)); }
      return mark ? { name, points, mark } : { name, points };
    }),
    corners: t.c.map(([px, py, a, b]) => { const [lat, lon] = at(px, py); return { lat, lon, names: [a, b] }; }),
    places: t.p.map(([px, py, kind, name, label]) => { const [lat, lon] = at(px, py); return label ? { lat, lon, kind, name, label } : { lat, lon, kind, name }; }),
  };
}

export const mergeTiles = (list) => ({
  streets: list.flatMap((d) => d.streets),
  corners: list.flatMap((d) => d.corners),
  places: list.flatMap((d) => d.places),
});

// Meters from a point to a street piece, treating the ground as flat over a few blocks.
function distanceToLine(pos, points) {
  const k = Math.cos((pos.lat * Math.PI) / 180) * 111320;
  const px = pos.lon * k, py = pos.lat * 110574;
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const ax = points[i][1] * k, ay = points[i][0] * 110574, bx = points[i + 1][1] * k, by = points[i + 1][0] * 110574;
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}

// Where you are, in words: "5th Avenue & East 9th Street" at a corner, the street name, or a place's name.
export function whereAmI(pos, data) {
  let street = null, sd = Infinity;
  for (const s of data.streets) { const d = distanceToLine(pos, s.points); if (d < sd) { sd = d; street = s.name; } }
  if (street && sd <= 60) {
    let corner = null, cd = Infinity;
    for (const c of data.corners) { const d = distanceMeters(pos, c); if (d < cd && c.names.includes(street)) { cd = d; corner = c; } }
    if (corner && cd <= 30) return { label: corner.names.join(' & '), kind: 'corner', street };
    return { label: street, kind: 'street', street };
  }
  let place = null, pd = Infinity;
  for (const p of data.places) { const d = distanceMeters(pos, p); if (d < pd) { pd = d; place = p; } }
  if (place && pd <= 120) return { label: place.name, kind: 'place', street: null };
  return { label: null, kind: 'none', street: null };
}
