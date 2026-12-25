import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { decodeTile, mergeTiles, tileKey } from '../35-find-your-way/20-read-the-tiles.js';
import { distanceMeters, bearingDegrees } from '../35-find-your-way/10-measure-the-ground.js';
import { buildNetwork, nearestPoint, distanceField, streetMeters, fallbackMeters, tilesInBox, ACCESS } from './20-measure-the-streets.js';

const tilesDir = fileURLToPath(new URL('../60-map-the-city/tiles/', import.meta.url));
const known = new Set(JSON.parse(readFileSync(join(tilesDir, 'index.json'), 'utf8')).tiles);
const tileCache = new Map();
const tile = (k) => { if (!tileCache.has(k)) tileCache.set(k, known.has(k) ? decodeTile(JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'))) : { streets: [], corners: [], places: [] }); return tileCache.get(k); };

// ---- small, made-up streets ----
// A 3 x 3 block grid, 100 m blocks, aligned north-south. Points in meters from a corner, turned into lat/lon.
const O = { lat: 40.73, lon: -74 };
const ll = (x, y) => [O.lat + y / 110574, O.lon + x / (111320 * Math.cos((O.lat * Math.PI) / 180))];
const pt = (x, y) => { const [lat, lon] = ll(x, y); return { lat, lon }; };
const grid = { streets: [], corners: [], places: [] };
for (let i = 0; i <= 3; i++) {
  grid.streets.push({ name: `Street ${i}`, points: [0, 1, 2, 3].map((j) => ll(j * 100, i * 100)) });
  grid.streets.push({ name: `Avenue ${i}`, points: [0, 1, 2, 3].map((j) => ll(i * 100, j * 100)) });
}

test('the network joins street pieces where they share a point', () => {
  const net = buildNetwork(grid);
  assert.equal(net.count, 16); // every crossing once
  const n = nearestPoint(net, pt(102, 3));
  assert.ok(n.meters < 5);
});

test('street distance on a grid is the walk around the blocks, not the diagonal', () => {
  const net = buildNetwork(grid);
  const field = distanceField(net, pt(0, 0));
  const m = streetMeters(net, field, pt(300, 300));
  assert.ok(Math.abs(m - 600) < 3, `got ${m}`); // straight line is 424 m
});

test('getting from your spot to the nearest street counts 1.41 times the straight line', () => {
  const net = buildNetwork(grid);
  const field = distanceField(net, pt(0, 0));
  const m = streetMeters(net, field, pt(300, 320)); // 20 m north of the far corner
  assert.ok(Math.abs(m - (600 + 20 * ACCESS)) < 3, `got ${m}`);
});

test('mid-block counts from where you stand on the street, not from the nearest corner', () => {
  const net = buildNetwork(grid);
  // along Street 0, from 50 m to 150 m east: 100 m, past one corner
  assert.ok(Math.abs(streetMeters(net, distanceField(net, pt(50, 0)), pt(150, 0)) - 100) < 1);
  // both on the same block: 60 m, not out to a corner and back
  assert.ok(Math.abs(streetMeters(net, distanceField(net, pt(20, 0)), pt(80, 0)) - 60) < 1);
  // 10 m off the street, mid-block: 1.41 times the 10 m each end, plus the walk along the street
  assert.ok(Math.abs(streetMeters(net, distanceField(net, pt(50, 10)), pt(250, 10)) - (200 + 2 * 10 * ACCESS)) < 1);
});

test('a point the network does not reach falls back to 1.3 x 1.41 x straight + 200 m', () => {
  const net = buildNetwork(grid);
  const field = distanceField(net, pt(0, 0));
  const far = pt(3000, 3000);
  const m = streetMeters(net, field, far);
  assert.ok(Math.abs(m - fallbackMeters(pt(0, 0), far)) < 1);
  assert.ok(Math.abs(fallbackMeters(pt(0, 0), pt(300, 0)) - (1.3 * Math.SQRT2 * 300 + 200)) < 1);
});

test('two pieces of the network with no street between them are not joined across the gap', () => {
  const island = { streets: [...grid.streets, { name: 'Island Road', points: [ll(500, 0), ll(500, 300)] }], corners: [], places: [] };
  const net = buildNetwork(island);
  const field = distanceField(net, pt(0, 0));
  const m = streetMeters(net, field, pt(500, 150));
  assert.ok(m >= fallbackMeters(pt(0, 0), pt(500, 150)) - 1, `an island must not look close: ${m}`);
});

test('the tiles in a box, as tile keys', () => {
  const keys = tilesInBox([{ lat: 40.7308, lon: -73.9973 }, { lat: 40.7359, lon: -73.9911 }], 0);
  assert.ok(keys.includes(tileKey(40.7308, -73.9973)) && keys.includes(tileKey(40.7359, -73.9911)));
  assert.ok(tilesInBox([{ lat: 40.73, lon: -74 }], 500).length >= 4);
});

// ---- the real map: the estimate is never shorter than the real shortest walk on the tiles' streets ----
// The test's own Dijkstra, over every street in the city, written here and nowhere else.
function cityGraph() {
  const ids = new Map(); const pts = []; const adj = [];
  const id = (lat, lon) => { const k = `${Math.round(lat * 1e5)},${Math.round(lon * 1e5)}`; let i = ids.get(k); if (i == null) { i = pts.length; ids.set(k, i); pts.push({ lat, lon }); adj.push([]); } return i; };
  for (const k of known) for (const s of tile(k).streets) for (let j = 0; j < s.points.length - 1; j++) {
    const a = id(...s.points[j]); const b = id(...s.points[j + 1]);
    if (a === b) continue;
    const d = distanceMeters(pts[a], pts[b]);
    adj[a].push([b, d]); adj[b].push([a, d]);
  }
  const corners = [];
  for (const k of known) for (const c of tile(k).corners) { const i = ids.get(`${Math.round(c.lat * 1e5)},${Math.round(c.lon * 1e5)}`); if (i != null) corners.push(i); }
  return { pts, adj, corners };
}
function dijkstra(g, from, targets) {
  const dist = new Float64Array(g.pts.length).fill(Infinity);
  dist[from] = 0;
  const heap = [[0, from]];
  const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) return; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
  const left = new Set(targets);
  while (heap.length) {
    const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; down(0); }
    const [d, u] = top;
    if (d > dist[u]) continue;
    left.delete(u); if (!left.size) break;
    for (const [v, w] of g.adj[u]) if (d + w < dist[v]) { dist[v] = d + w; heap.push([d + w, v]); up(heap.length - 1); }
  }
  return dist;
}
// Manhattan, Battery to 110th Street, inside the rivers.
const MANHATTAN = [[40.7005, -74.019], [40.706, -74.0], [40.7105, -73.978], [40.728, -73.9715], [40.743, -73.9715], [40.758, -73.9585], [40.775, -73.943], [40.796, -73.929], [40.799, -73.95], [40.805, -73.97], [40.77, -73.995], [40.75, -74.009], [40.73, -74.011]];
const inManhattan = (p) => { let c = false; for (let i = 0, j = MANHATTAN.length - 1; i < MANHATTAN.length; j = i++) { const [yi, xi] = MANHATTAN[i], [yj, xj] = MANHATTAN[j]; if ((yi > p.lat) !== (yj > p.lat) && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
const offGrid = (a, b) => ((((bearingDegrees(a, b) - 29) % 90) + 90) % 90); // 45 is diagonal to the 29-degree grid

test('on Manhattan pairs, diagonal ones included, the street estimate is never below the shortest street walk', () => {
  const g = cityGraph();
  const cs = g.corners.filter((i) => inManhattan(g.pts[i]));
  let seed = 3; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const rows = [];
  for (let s = 0; s < 12; s++) {
    const b = cs[Math.floor(rnd() * cs.length)];
    const from = []; let tries = 0;
    while (from.length < 10 && tries++ < 10000) {
      const a = cs[Math.floor(rnd() * cs.length)];
      const d = distanceMeters(g.pts[a], g.pts[b]);
      // half of them diagonal to the grid, where the street walk is up to 1.41 times the straight line
      const wantDiag = from.length % 2 === 0;
      const ang = offGrid(g.pts[a], g.pts[b]);
      if (d > 200 && d < 4000 && (!wantDiag || (ang > 35 && ang < 55))) from.push(a);
    }
    const truth = dijkstra(g, b, from);
    // What the game does: the tiles in the box around both ends, joined, distances from the destination.
    const box = tilesInBox([g.pts[b], ...from.map((a) => g.pts[a])], 500);
    const net = buildNetwork(mergeTiles(box.map(tile)));
    const field = distanceField(net, g.pts[b]);
    for (const a of from) rows.push({ truth: truth[a], est: streetMeters(net, field, g.pts[a]), fall: fallbackMeters(g.pts[a], g.pts[b]), straight: distanceMeters(g.pts[a], g.pts[b]), ang: offGrid(g.pts[a], g.pts[b]) });
  }
  const diag = rows.filter((r) => r.ang > 35 && r.ang < 55);
  assert.ok(rows.length >= 100 && diag.length >= 50, `${rows.length} pairs, ${diag.length} diagonal`);
  for (const r of rows) {
    assert.ok(Number.isFinite(r.truth));
    assert.ok(r.est >= r.truth - 0.5, `estimate ${r.est.toFixed(0)} m is below the street walk ${r.truth.toFixed(0)} m`);
    assert.ok(r.fall >= r.truth - 0.5, `fallback ${r.fall.toFixed(0)} m is below the street walk ${r.truth.toFixed(0)} m`);
  }
  // and it is not wildly pessimistic either: within 10% for the typical pair
  const ratios = rows.map((r) => r.est / r.truth).sort((x, y) => x - y);
  assert.ok(ratios[Math.floor(ratios.length / 2)] < 1.1, `median ${ratios[Math.floor(ratios.length / 2)]}`);
  // diagonal pairs really are longer than the straight line, which is why straight-line would be optimistic
  const diagStretch = diag.map((r) => r.truth / r.straight).sort((x, y) => x - y);
  assert.ok(diagStretch[Math.floor(diagStretch.length / 2)] > 1.2);
});

// ---- tile seams ----
// The cutter clips streets at tile edges and each tile rounds to its own corner, so the two halves of a street
// can miss each other by a meter. These three Manhattan streets do (found by listing street ends on a seam
// that only one tile has). Walking along them across the seam must still be about the straight line.
const SEAMS = [
  { street: 'Broadway', at: { lat: 40.73831, lon: -73.99 } },
  { street: 'East 23rd Street', at: { lat: 40.74, lon: -73.9859 } },
  { street: 'East 105th Street', at: { lat: 40.79293, lon: -73.95 } },
];
test('a walk across a tile seam on a plain stretch of street is less than 1.5 times the straight line', (t) => {
  for (const { street, at } of SEAMS) {
    const keys = tilesInBox([at], 600);
    const data = mergeTiles(keys.map(tile));
    const on = data.corners.filter((c) => c.names.includes(street));
    // the nearest corner on this street in the seam point's tile, and the nearest in the tile across the seam
    const home = tileKey(at.lat, at.lon);
    const sides = [on.filter((c) => tileKey(c.lat, c.lon) === home), on.filter((c) => tileKey(c.lat, c.lon) !== home)]
      .map((list) => list.sort((p, q) => distanceMeters(p, at) - distanceMeters(q, at))[0]);
    assert.ok(sides[0] && sides[1], `corners on both sides of the seam on ${street}`);
    const straight = distanceMeters(sides[0], sides[1]);
    const joined = streetMeters(buildNetwork(data), distanceField(buildNetwork(data), sides[0]), sides[1]);
    const unjoined = streetMeters(buildNetwork(data, { joinMeters: 0 }), distanceField(buildNetwork(data, { joinMeters: 0 }), sides[0]), sides[1]);
    t.diagnostic(`${street}: straight ${straight.toFixed(0)} m, joined ${joined.toFixed(0)} m, without joining ${unjoined.toFixed(0)} m`);
    assert.ok(joined < 1.5 * straight, `${street}: ${joined.toFixed(0)} m by street for ${straight.toFixed(0)} m straight`);
  }
});

// The 1,996 Manhattan corner pairs from the design note: network distance over grid distance at 29 degrees.
test('Manhattan pairs: network distance over grid distance, median and 95th percentile', (t) => {
  const all = mergeTiles([...known].map(tile));
  const net = buildNetwork(all);
  const MAN = [[40.7005, -74.019], [40.706, -74.0], [40.7105, -73.978], [40.728, -73.9715], [40.743, -73.9715], [40.758, -73.9585], [40.775, -73.943], [40.796, -73.929], [40.799, -73.95], [40.805, -73.97], [40.77, -73.995], [40.75, -74.009], [40.73, -74.011], [40.7005, -74.019]];
  const inside = (p) => { let c = false; for (let i = 0, j = MAN.length - 1; i < MAN.length; j = i++) { const [yi, xi] = MAN[i], [yj, xj] = MAN[j]; if ((yi > p.lat) !== (yj > p.lat) && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
  // corners that are real junctions of the network, as in the note's measurement
  const seen = new Set(); const cs = [];
  for (const c of all.corners) { const n = nearestPoint(net, c); if (n && n.meters < 1 && net.adj[n.i].length >= 2 && inside(c) && !seen.has(n.i)) { seen.add(n.i); cs.push(c); } }
  const grid = (a, b) => { const th = (29 * Math.PI) / 180; const k = Math.cos((a.lat * Math.PI) / 180) * 111320; const dx = (b.lon - a.lon) * k, dy = (b.lat - a.lat) * 110574; return Math.abs(dx * Math.cos(th) - dy * Math.sin(th)) + Math.abs(dx * Math.sin(th) + dy * Math.cos(th)); };
  let seed = 3; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const ratios = [];
  for (let s = 0; s < 80; s++) {
    const a = cs[Math.floor(rnd() * cs.length)];
    const field = distanceField(net, a, { maxMeters: 15000 });
    for (let n = 0; n < 25;) {
      const b = cs[Math.floor(rnd() * cs.length)];
      const d = distanceMeters(a, b);
      if (d <= 150 || d >= 6000) continue;
      n++;
      const m = streetMeters(net, field, b);
      ratios.push(m / grid(a, b));
    }
  }
  ratios.sort((x, y) => x - y);
  const med = ratios[Math.floor(0.5 * (ratios.length - 1))], p95 = ratios[Math.floor(0.95 * (ratios.length - 1))];
  t.diagnostic(`${ratios.length} pairs: network / grid at 29 degrees, median ${med.toFixed(3)}, 95th percentile ${p95.toFixed(3)}`);
  assert.equal(ratios.length, 2000);
  assert.ok(med > 0.9 && med < 1.1, `median ${med}`);
  assert.ok(p95 < 1.3, `95th percentile ${p95}`);
});
