// What lies ahead: the real place where a storylet can wait, and, for somebody with no destination, a loose direction to run in. Pure.
import { distanceMeters, bearingDegrees, angleBetween, compassWord } from './10-measure-the-ground.js';
import { candidates, spotsAlongRoads } from './30-pick-the-targets.js';

const AHEAD = 75; // degrees either side of the way you are going
const APART = 80; // meters between two places in use
const NEAREST = 60; // closer than this you are already there

// find(kinds, meters): the nearest place of those kinds, one ahead before one behind; kinds null is any. toward: a bearing, or null.
// taken: places in use. keep(place): whether it may be used at all (not right beside the destination).
export function placeFinder(pos, data, { toward = null, taken = [], keep = () => true, roads = false, max = 1400 } = {}) {
  const free = (c) => !taken.some((t) => t.name === c.name || distanceMeters(t, c) < APART);
  const named = candidates(pos, data, { min: NEAREST, max }).filter(free);
  let along = null;
  const best = (list) => {
    const ahead = toward == null ? [] : list.filter((c) => angleBetween(toward, c.bearing) <= AHEAD);
    return ahead.find(keep) || list.find((c) => !ahead.includes(c) && keep(c)) || null;
  };
  return (kinds, meters) => {
    const near = (list) => list.filter((c) => c.dist <= meters && (!kinds || kinds.includes(c.kind)));
    const hit = best(near(named));
    if (hit || !roads || (kinds && !kinds.includes('corner'))) return hit;
    along ||= spotsAlongRoads(pos, data, { max }).filter(free);
    return best(near(along));
  };
}

export const AIM_REACHED = 120; // meters from what a loose direction points at: time for another
export const AIM_LEFT = 250; // further from it than at first by this much: you went your own way
const LANDMARK = ['water', 'green', 'square', 'art', 'books', 'transit', 'faith', 'civic'];

// The side with the most different kinds of place within about a kilometer, and something there to name. going: the way you are running, which
// is kept to. Returns { kind, name, lat, lon, bearing, dist, word }, or null where the map has nothing to point at.
export function looseDirection(pos, data, { going = null, roads = false } = {}) {
  const all = candidates(pos, data, { min: 250, max: 1200 });
  const pool = all.length || !roads ? all : spotsAlongRoads(pos, data, { max: 3000 });
  const sides = [];
  for (let b = 0; b < 360; b += 45) {
    if (going != null && angleBetween(going, b) > 90) continue;
    const there = pool.filter((c) => angleBetween(b, c.bearing) <= 22.5);
    if (!there.length) continue;
    const to = LANDMARK.flatMap((k) => there.filter((c) => c.kind === k && c.dist >= 400).slice(0, 1))[0] || there.filter((c) => c.dist >= 400)[0] || there.at(-1);
    sides.push({ to, score: new Set(there.map((c) => c.kind)).size * 100 + Math.min(99, there.length) });
  }
  const best = sides.sort((a, b) => b.score - a.score)[0];
  return best ? { ...best.to, word: compassWord(best.to.bearing) } : null;
}
export const aimIsOld = (aim, pos) => { const d = distanceMeters(pos, aim); return d <= AIM_REACHED || d > aim.dist + AIM_LEFT; };
export const aimNow = (aim, pos) => { const bearing = bearingDegrees(pos, aim); return { ...aim, bearing, word: compassWord(bearing) }; };
