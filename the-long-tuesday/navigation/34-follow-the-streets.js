// The streets as a net: where they cross, which turns come next, and the way along them from one place to another. Streets that cross share a
// point (25-cut-the-map keeps it), so nothing has to be guessed. A street is { name, points: [[lat, lon], ...] }. Pure.
import { distanceMeters, bearingDegrees, angleBetween, stepToward } from './10-measure-the-ground.js';

const ON_IT = 25; // meters from a street to be on it
const SAME_WAY = 40; // degrees between a street and the way they are going
const STRAIGHT = 40, BACK = 140; // degrees: a street that bends less than the first goes on, more than the second goes back
const LOOK = 30; // meters along a street that say which way it leads: the first few are often a rounded corner
const NAME_HELPS = 25; // degrees: the same street goes on, even when it bends a little more than another one

const signed = (from, to) => ((to - from + 540) % 360) - 180; // less than 0 is to the left
const keyOf = ([lat, lon]) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
const nets = new WeakMap();
export function netOf(streets) {
  if (nets.has(streets)) return nets.get(streets);
  const nodes = new Map(), edges = [];
  const node = (p) => { const k = keyOf(p); if (!nodes.has(k)) nodes.set(k, { key: k, lat: p[0], lon: p[1], to: [] }); return nodes.get(k); };
  for (const s of streets) for (let i = 1; i < s.points.length; i++) {
    const a = node(s.points[i - 1]), b = node(s.points[i]);
    if (a === b || a.to.some((x) => x.node === b)) continue;
    const meters = distanceMeters(a, b);
    a.to.push({ node: b, name: s.name, meters }); b.to.push({ node: a, name: s.name, meters }); edges.push({ a, b, name: s.name });
  }
  const net = { nodes, edges };
  nets.set(streets, net);
  return net;
}

// The nearest point of the line from a to b.
function nearestOn(p, a, b) {
  const x = Math.cos((p.lat * Math.PI) / 180) * 111195, y = 111195;
  const ax = (a.lon - p.lon) * x, ay = (a.lat - p.lat) * y, dx = (b.lon - a.lon) * x, dy = (b.lat - a.lat) * y;
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return { lat: a.lat + t * (b.lat - a.lat), lon: a.lon + t * (b.lon - a.lon), meters: Math.hypot(ax + t * dx, ay + t * dy) };
}
export const lengthOf = (path) => path.slice(1).reduce((t, p, i) => t + distanceMeters(path[i], p), 0);
export const metersFromPath = (p, path) => path.slice(1).reduce((m, b, i) => Math.min(m, nearestOn(p, path[i], b).meters), Infinity);

// Which way a street leads from a crossing, seen a little way along it.
function leads(node, first) {
  let from = node, x = first, gone = first.meters;
  while (gone < LOOK) {
    const back = from, here = x.node, was = bearingDegrees(back, here);
    const next = here.to.filter((e) => e.node !== back).map((e) => ({ e, bend: Math.abs(signed(was, bearingDegrees(here, e.node))) })).sort((a, b) => a.bend - b.bend)[0];
    if (!next || next.bend > 90) break;
    from = here; x = next.e; gone += x.meters;
  }
  return { bearing: bearingDegrees(node, x.node), meters: gone };
}
// From a crossing, having come from `back` going `course`: the street that goes on (or null), and the ones that are a turn.
function choices(node, back, course, name) {
  const all = node.to.filter((e) => e.node !== back).map((e) => { const l = leads(node, e); return { ...e, bearing: l.bearing, far: l.meters, bend: signed(course, l.bearing) }; });
  const on = all.filter((e) => Math.abs(e.bend) < STRAIGHT + (e.name === name ? NAME_HELPS : 0)).sort((a, b) => Math.abs(a.bend) - (a.name === name ? NAME_HELPS : 0) - (Math.abs(b.bend) - (b.name === name ? NAME_HELPS : 0)))[0] || null;
  return { on, turns: all.filter((e) => e !== on && Math.abs(e.bend) >= STRAIGHT && Math.abs(e.bend) <= BACK && e.far >= LOOK).map((e) => ({ side: e.bend < 0 ? 'left' : 'right', bearing: e.bearing, name: e.name })) };
}

// What is ahead of somebody on a street who keeps going: { path, crossings: [{ lat, lon, dist, on, turns }] } up to `meters`, or null when they are on
// no street that goes their way. on: whether the street goes on there. Where a street only bends there is no crossing.
export function roadAhead(pos, streets, course, meters = 250) {
  const { edges } = netOf(streets);
  let at = null;
  for (const e of edges) {
    const near = nearestOn(pos, e.a, e.b);
    if (near.meters > ON_IT || (at && near.meters >= at.near.meters)) continue;
    const way = bearingDegrees(e.a, e.b), forward = angleBetween(way, course) <= SAME_WAY, backward = angleBetween((way + 180) % 360, course) <= SAME_WAY;
    if (forward || backward) at = { near, name: e.name, back: forward ? e.a : e.b, node: forward ? e.b : e.a };
  }
  if (!at) return null;
  const path = [{ lat: at.near.lat, lon: at.near.lon }], crossings = [];
  let { back, node, name } = at, gone = 0;
  const seen = new Set();
  while (gone < meters && !seen.has(node)) {
    seen.add(node);
    const last = path.at(-1), d = distanceMeters(last, node);
    if (gone + d > meters) { path.push(stepToward(last, node, meters - gone)); break; }
    gone += d; path.push({ lat: node.lat, lon: node.lon });
    // The way they come in is judged over the last bit of the street too.
    const from = path.findLast((p) => distanceMeters(p, node) >= 15), way = from ? bearingDegrees(from, node) : course;
    const { on, turns } = choices(node, back, way, name);
    if (turns.length) crossings.push({ lat: node.lat, lon: node.lon, dist: gone, on: !!on, turns });
    if (!on) break;
    back = node; node = on.node; name = on.name;
  }
  return { path, crossings };
}

// Along the streets, at every crossing the way nearest to `bearing`, for about `meters`. Null when there is no street close by.
export function wander(streets, from, bearing, meters = 600) {
  const { edges } = netOf(streets), off = (a, b) => angleBetween(bearingDegrees(a, b), bearing);
  const near = edges.reduce((best, e) => { const n = nearestOn(from, e.a, e.b); return !best || n.meters < best.meters ? { ...n, e } : best; }, null);
  if (!near) return null;
  const path = [{ lat: near.lat, lon: near.lon }];
  let { a: back, b: node } = near.e, gone = 0;
  if (distanceMeters(near, back) > 1 && (distanceMeters(near, node) <= 1 || off(node, back) < off(back, node))) [back, node] = [node, back];
  const been = new Map();
  while (gone < meters) {
    gone += distanceMeters(path.at(-1), node); path.push({ lat: node.lat, lon: node.lon }); been.set(node, (been.get(node) || 0) + 1);
    const next = node.to.map((e) => e.node).filter((n) => n !== back || node.to.length === 1).sort((p, q) => (been.get(p) || 0) - (been.get(q) || 0) || off(node, p) - off(node, q))[0];
    if (!next || path.length > 400) break;
    [back, node] = [node, next];
  }
  return path;
}

// The way along the streets from one place to another, as points, ending at the place itself. Null when no streets lead there.
export function routeAlong(streets, from, to) {
  const { edges } = netOf(streets);
  const closest = (p) => edges.reduce((best, e) => { const n = nearestOn(p, e.a, e.b); return !best || n.meters < best.meters ? { ...n, e } : best; }, null);
  const start = closest(from), end = closest(to);
  if (!start) return null;
  const point = ({ lat, lon }) => ({ lat, lon });
  if (start.e === end.e) return [point(start), point(end), point(to)];
  const cost = new Map(), came = new Map(), done = new Set(), open = [];
  const push = (node, c, back) => { if (c < (cost.get(node) ?? Infinity)) { cost.set(node, c); came.set(node, back); open.push([c, node]); } };
  for (const n of [start.e.a, start.e.b]) push(n, distanceMeters(start, n), null);
  const last = (n) => (n === end.e.a || n === end.e.b ? distanceMeters(n, end) : Infinity);
  let best = Infinity, found = null;
  while (open.length) {
    let i = 0; for (let j = 1; j < open.length; j++) if (open[j][0] < open[i][0]) i = j;
    const [c, node] = open.splice(i, 1)[0];
    if (done.has(node)) continue;
    if (c >= best) break;
    done.add(node);
    if (c + last(node) < best) { best = c + last(node); found = node; }
    for (const e of node.to) if (!done.has(e.node)) push(e.node, c + e.meters, node);
  }
  if (!found) return null;
  const nodes = []; for (let n = found; n; n = came.get(n)) nodes.unshift(point(n));
  return [point(start), ...nodes, point(end), point(to)];
}
