// Street distance, never straight-line. Joins the tiles' street pieces into one network and works out how far
// every street point is from one place, walking only along streets. Pure: give it decoded tiles.
// The tiles hold only named streets (primary to residential, and pedestrian streets): no footpaths, no motorways.
// A real walk is never longer than a path through this network, so the distances are never short.
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';
import { CELL, tileKey } from '../35-find-your-way/20-read-the-tiles.js';

export const ACCESS = Math.SQRT2; // from your exact spot to the nearest street point: 1.41 times the straight line
export const JOIN_METERS = 2; // street ends this close at a tile seam are the same point (each tile rounds to its own corner)
export const NEAR_METERS = 300; // further than this from any street point, the network does not cover you
const BUCKET = 0.001; // degrees, about 110 m by 85 m

// Used when the network does not reach: never fell short on 1,996 Manhattan pairs (closest: 1.14 times the street walk).
export const fallbackMeters = (a, b) => 1.3 * Math.SQRT2 * distanceMeters(a, b) + 200;

const onSeam = (v) => { const f = v / CELL - Math.round(v / CELL); return Math.abs(f) * CELL * 1e5 < 3; };

export function buildNetwork(data, { joinMeters = JOIN_METERS } = {}) {
  const lat = [], lon = [], adj = [];
  const exact = new Map();
  const buckets = new Map();
  const bkey = (y, x) => `${Math.floor(y / BUCKET)}_${Math.floor(x / BUCKET)}`;
  const addToBucket = (i) => { const k = bkey(lat[i], lon[i]); (buckets.get(k) || buckets.set(k, []).get(k)).push(i); };
  const near = (y, x, meters) => {
    const by = Math.floor(y / BUCKET), bx = Math.floor(x / BUCKET);
    let best = -1, bd = meters;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const i of buckets.get(`${by + dy}_${bx + dx}`) || []) {
      const d = distanceMeters({ lat: y, lon: x }, { lat: lat[i], lon: lon[i] });
      if (d <= bd) { bd = d; best = i; }
    }
    return best;
  };
  const id = (y, x) => {
    const k = `${Math.round(y * 1e5)},${Math.round(x * 1e5)}`;
    let i = exact.get(k);
    if (i != null) return i;
    if (joinMeters > 0 && (onSeam(y) || onSeam(x))) { i = near(y, x, joinMeters); if (i >= 0) { exact.set(k, i); return i; } }
    i = lat.length; lat.push(y); lon.push(x); adj.push([]); exact.set(k, i); addToBucket(i);
    return i;
  };
  // Street pieces, also kept in buckets (every bucket their box touches), so a position snaps onto the street itself.
  const segs = []; const segBuckets = new Map();
  for (const s of data.streets) {
    for (let j = 0; j < s.points.length - 1; j++) {
      const a = id(s.points[j][0], s.points[j][1]);
      const b = id(s.points[j + 1][0], s.points[j + 1][1]);
      if (a === b) continue;
      const d = distanceMeters({ lat: lat[a], lon: lon[a] }, { lat: lat[b], lon: lon[b] });
      adj[a].push(b, d); adj[b].push(a, d);
      const k = segs.length; segs.push(a, b, d);
      const y0 = Math.floor(Math.min(lat[a], lat[b]) / BUCKET), y1 = Math.floor(Math.max(lat[a], lat[b]) / BUCKET);
      const x0 = Math.floor(Math.min(lon[a], lon[b]) / BUCKET), x1 = Math.floor(Math.max(lon[a], lon[b]) / BUCKET);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const bk = `${y}_${x}`; (segBuckets.get(bk) || segBuckets.set(bk, []).get(bk)).push(k / 3); }
    }
  }
  return { count: lat.length, lat: Float64Array.from(lat), lon: Float64Array.from(lon), adj, buckets, bkey, segs: Float64Array.from(segs), segBuckets };
}

// The street point nearest to pos, within NEAR_METERS, or null.
export function nearestPoint(net, pos) {
  const by = Math.floor(pos.lat / BUCKET), bx = Math.floor(pos.lon / BUCKET);
  const reach = 3; // buckets each way: at least 255 m east-west, 330 m north-south
  let best = -1, bd = Infinity;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) for (const i of net.buckets.get(`${by + dy}_${bx + dx}`) || []) {
    const d = distanceMeters(pos, { lat: net.lat[i], lon: net.lon[i] });
    if (d < bd) { bd = d; best = i; }
  }
  return best >= 0 && bd <= NEAR_METERS ? { i: best, meters: bd } : null;
}

// Where pos meets the street: the nearest street piece (k), how far along it (t, 0 to 1), its ends and length,
// and how far pos is from it. Within NEAR_METERS, or null. Flat ground over a few hundred meters.
export function snap(net, pos) {
  const kx = Math.cos((pos.lat * Math.PI) / 180) * 111320, ky = 110574;
  const by = Math.floor(pos.lat / BUCKET), bx = Math.floor(pos.lon / BUCKET);
  let best = null, bd = NEAR_METERS;
  const looked = new Set();
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) for (const k of net.segBuckets.get(`${by + dy}_${bx + dx}`) || []) {
    if (looked.has(k)) continue; looked.add(k);
    const a = net.segs[3 * k], b = net.segs[3 * k + 1];
    const ax = (net.lon[a] - pos.lon) * kx, ay = (net.lat[a] - pos.lat) * ky, bxx = (net.lon[b] - pos.lon) * kx, byy = (net.lat[b] - pos.lat) * ky;
    const vx = bxx - ax, vy = byy - ay, l2 = vx * vx + vy * vy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / l2)) : 0;
    const d = Math.hypot(ax + t * vx, ay + t * vy);
    if (d <= bd) { bd = d; best = { k, a, b, t, len: net.segs[3 * k + 2], meters: d }; }
  }
  return best;
}

// How far every street point is from `from`, along streets. Stops past maxMeters (those stay Infinity).
export function distanceField(net, from, { maxMeters = Infinity } = {}) {
  const dist = new Float64Array(net.count).fill(Infinity);
  const start = snap(net, from);
  if (start) {
    const off = start.meters * ACCESS;
    dist[start.a] = off + start.t * start.len;
    dist[start.b] = Math.min(dist[start.b], off + (1 - start.t) * start.len);
    // a binary heap of point numbers, keyed by dist
    const heap = [start.a, start.b];
    const less = (a, b) => dist[heap[a]] < dist[heap[b]];
    const swap = (a, b) => { const t = heap[a]; heap[a] = heap[b]; heap[b] = t; };
    if (less(1, 0)) swap(0, 1);
    const keyOf = new Float64Array(net.count).fill(Infinity); // the dist each heap entry was pushed with
    const seen = new Uint8Array(net.count);
    while (heap.length) {
      const u = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(l, m)) m = l; if (r < heap.length && less(r, m)) m = r; if (m === i) break; swap(i, m); i = m; }
      }
      if (seen[u]) continue;
      seen[u] = 1;
      if (dist[u] > maxMeters) break;
      const a = net.adj[u];
      for (let k = 0; k < a.length; k += 2) {
        const v = a[k], nd = dist[u] + a[k + 1];
        if (nd < dist[v]) {
          dist[v] = nd; keyOf[v] = nd;
          heap.push(v);
          for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!less(i, p)) break; swap(i, p); i = p; }
        }
      }
    }
    for (let i = 0; i < net.count; i++) if (!seen[i]) dist[i] = Infinity;
  }
  return { from: { lat: from.lat, lon: from.lon }, start, dist };
}

// Street meters from pos to the field's starting place. Off the network, or not reached: the fallback.
export function streetMeters(net, field, pos) {
  const n = snap(net, pos);
  if (!n) return fallbackMeters(field.from, pos);
  let d = Math.min(field.dist[n.a] + n.t * n.len, field.dist[n.b] + (1 - n.t) * n.len);
  const s = field.start;
  if (s && s.k === n.k) d = Math.min(d, s.meters * ACCESS + Math.abs(s.t - n.t) * n.len); // the same piece of street
  return Number.isFinite(d) ? d + n.meters * ACCESS : fallbackMeters(field.from, pos);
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
