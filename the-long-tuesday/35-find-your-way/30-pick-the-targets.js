// Which three real places to offer, and which beat waits at each. The direction you walk is the choice.
import { distanceMeters, bearingDegrees, angleBetween } from './10-measure-the-ground.js';

export const MIN_APART_DEGREES = 60;
export const KIND_LABEL = { green: 'Park', water: 'Water', transit: 'Subway', faith: 'Faith', books: 'Library', civic: 'Civic', food: 'Cafe', square: 'Square', art: 'Art', corner: 'Corner' };

export function candidates(pos, data, { min = 100, max = 700 } = {}) {
  const out = [];
  const add = (kind, name, lat, lon) => {
    const dist = distanceMeters(pos, { lat, lon });
    if (dist >= min && dist <= max) out.push({ kind, name, lat, lon, dist, bearing: bearingDegrees(pos, { lat, lon }) });
  };
  for (const p of data.places) add(p.kind, p.name, p.lat, p.lon);
  for (const c of data.corners) add('corner', c.names.join(' & '), c.lat, c.lon);
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}

// things: the beats that are next, in story order: [{ id, livesAt: [kinds] }]. Same inputs always give the same answer.
export function pickTargets(pos, data, things, { count = 3, round = 1 } = {}) {
  if (!things.length) return [];
  let pool = candidates(pos, data);
  if (pool.length < count) pool = candidates(pos, data, { min: 60, max: 1200 });
  const spin = (round - 1) % things.length;
  const order = [...things.slice(spin), ...things.slice(0, spin)];
  const chosen = [];
  const free = (c) => !chosen.some((o) => o.name === c.name || angleBetween(o.bearing, c.bearing) < MIN_APART_DEGREES);
  const take = (thing, c, fit) => chosen.push({ thing: thing.id, fit, ...c });
  for (const thing of order) { // first the places each thing likes
    if (chosen.length >= count) break;
    const c = pool.find((x) => (thing.livesAt || []).includes(x.kind) && free(x));
    if (c) take(thing, c, true);
  }
  for (const thing of order) { // then anywhere, so you are never left with fewer ways than there are places
    if (chosen.length >= count) break;
    if (chosen.some((o) => o.thing === thing.id)) continue;
    const c = pool.find(free);
    if (c) take(thing, c, false);
  }
  return chosen.sort((a, b) => a.bearing - b.bearing);
}

// You have arrived when you are within 30 m, or your phone's own doubt about where you are (up to 50 m).
export const arrivalRadius = (accuracy) => Math.min(50, Math.max(30, accuracy || 0));
export const hasArrived = (pos, option, accuracy) => distanceMeters(pos, option) <= arrivalRadius(accuracy);
