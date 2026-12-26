// Which three real places to offer, and which beat waits at each. The direction you walk is the choice.
import { distanceMeters, bearingDegrees, angleBetween } from './10-measure-the-ground.js';

export const MIN_APART_DEGREES = 60;
export const KIND_LABEL = { green: 'Park', water: 'Water', transit: 'Subway', faith: 'Faith', books: 'Library', civic: 'Civic', food: 'Cafe', square: 'Square', art: 'Art', corner: 'Corner', dest: 'To' };
// The word shown for a place: its own when it has one (a viewpoint, a beach), else its kind's.
export const placeLabel = (o) => o.label || KIND_LABEL[o.kind] || 'Place';

export function candidates(pos, data, { min = 100, max = 700 } = {}) {
  const out = [];
  const add = (kind, name, lat, lon, label) => {
    const dist = distanceMeters(pos, { lat, lon });
    if (dist >= min && dist <= max) out.push({ kind, name, lat, lon, dist, bearing: bearingDegrees(pos, { lat, lon }), ...(label ? { label } : {}) });
  };
  for (const p of data.places) add(p.kind, p.name, p.lat, p.lon, p.label);
  for (const c of data.corners) add('corner', c.names.join(' & '), c.lat, c.lon);
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}

// Spots along named roads and trails, every 100 m or so, for country where there is nothing else to walk to. Never along a main or private road.
const ROAD_MIN = 400;
export function spotsAlongRoads(pos, data, { max = MAX_RADIUS } = {}) {
  const out = [];
  for (const s of data.streets) {
    if (s.mark === 'busy') continue;
    for (let i = 1; i < s.points.length; i++) {
      const [a, b] = [s.points[i - 1], s.points[i]];
      const steps = Math.max(1, Math.ceil(distanceMeters({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) / 100));
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const at = { lat: a[0] + ((b[0] - a[0]) * j) / steps, lon: a[1] + ((b[1] - a[1]) * j) / steps };
        const dist = distanceMeters(pos, at);
        if (dist >= ROAD_MIN && dist <= max) out.push({ kind: 'corner', label: s.mark === 'trail' ? 'Trail' : 'Road', name: s.name, ...at, dist, bearing: bearingDegrees(pos, at) });
      }
    }
  }
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}

// How far to look, in meters. The search starts at the first radius and widens one step at a time.
export const RADII = [700, 1000, 1400, 2000, 3000];
export const MAX_RADIUS = RADII[RADII.length - 1]; // past this nothing more is offered: fewer than three ways show
export const COMPATIBLE_CAP = 1400; // how far to widen to find three places each of the kind its beat lives at

// things: the beats that are next, in story order: [{ id, livesAt: [kinds] }]. Same inputs always give the same answer.
// keep: which candidate places may be offered at all (trip uses it); without it, every one.
// At least three ways whenever places exist (and as many beats are waiting): the search widens until three places that
// suit their beats are found, up to COMPATIBLE_CAP; if there are not three, until three places of any kind are found, up to MAX_RADIUS.
// held: storylets that already wait somewhere near (glimpsed, not yet arrived at): they keep their places, and there is always room for one more.
// roads: when there are still too few, fill up with spots along named roads and trails (outside New York).
// avoid: names of places already used, left out while there are enough others.
export function pickTargets(pos, data, things, { count = 3, round = 1, keep = null, held = [], avoid = [], roads = false } = {}) {
  const waiting = held.filter((h) => !keep || keep(h)).map((h) => ({ ...h, dist: distanceMeters(pos, h), bearing: bearingDegrees(pos, h) }));
  if (!things.length) return waiting.sort((a, b) => a.bearing - b.bearing);
  count = Math.max(count, waiting.length + 1);
  const all = candidates(pos, data, { min: 60, max: MAX_RADIUS });
  const kept = (keep ? all.filter(keep) : all).filter((c) => !waiting.some((h) => h.name === c.name));
  const unused = kept.filter((c) => !avoid.includes(c.name));
  const pool = unused.length >= Math.min(count, things.length) ? unused : kept;
  const want = Math.min(count, waiting.length + things.length);
  const spin = (round - 1) % things.length;
  const order = [...things.slice(spin), ...things.slice(0, spin)];
  const waysAt = (radius) => {
    const near = pool.filter((c) => c.dist <= radius && (radius > RADII[0] || c.dist >= 100));
    const chosen = [...waiting];
    const free = (c) => !chosen.some((o) => o.name === c.name || angleBetween(o.bearing, c.bearing) < MIN_APART_DEGREES);
    const take = (thing, c, fit) => chosen.push({ thing: thing.id, fit, ...c });
    for (const thing of order) { // first the places each thing likes
      if (chosen.length >= count) break;
      const c = near.find((x) => (thing.livesAt || []).includes(x.kind) && free(x));
      if (c) take(thing, c, true);
    }
    for (const thing of order) { // then anywhere, so you are never left with fewer ways than there are places
      if (chosen.length >= count) break;
      if (chosen.some((o) => o.thing === thing.id)) continue;
      const c = near.find(free);
      if (c) take(thing, c, false);
    }
    return chosen.sort((a, b) => a.bearing - b.bearing);
  };
  for (const r of RADII) if (r <= COMPATIBLE_CAP) { const w = waysAt(r); if (w.filter((x) => x.fit).length >= want) return w; }
  for (const r of RADII) { const w = waysAt(r); if (w.length >= want) return w; }
  const ways = waysAt(MAX_RADIUS);
  if (roads) {
    const spots = spotsAlongRoads(pos, data);
    for (const thing of order) {
      if (ways.length >= want) break;
      if (ways.some((o) => o.thing === thing.id)) continue;
      // Two spots on one road are two ways when they lie in different directions, so only the direction counts here.
      const c = spots.find((x) => (!keep || keep(x)) && !ways.some((o) => angleBetween(o.bearing, x.bearing) < MIN_APART_DEGREES));
      if (c) ways.push({ thing: thing.id, fit: false, ...c });
    }
  }
  return ways.sort((a, b) => a.bearing - b.bearing);
}

// You have arrived when you are within 30 m, or your phone's own doubt about where you are (up to 50 m).
export const arrivalRadius = (accuracy) => Math.min(50, Math.max(30, accuracy || 0));
export const hasArrived = (pos, option, accuracy) => distanceMeters(pos, option) <= arrivalRadius(accuracy);
