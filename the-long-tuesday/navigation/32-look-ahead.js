// What lies ahead: a real place close by that a storylet can be seen at, and, for somebody with no destination, a loose direction to go in. Pure.
import { distanceMeters, bearingDegrees, angleBetween, compassWord } from './10-measure-the-ground.js';
import { candidates, spotsAlongRoads } from './30-pick-the-targets.js';
import { roadAhead, metersFromPath, routeAlong, lengthOf } from './34-follow-the-streets.js';

export const NEAR_METERS = 60; // meters from here: nothing nearer is picked
export const SIGHT_METERS = 160; // meters from the corner where they would turn, at most
// How long before that corner it comes up, in seconds at their pace: time to read it, or hear all of it, and still turn. In meters it is kept within limits.
const TURN_SECONDS = [45, 110], TURN_NEAR = [60, 120], TURN_FAR = [140, 240];
const within = (x, [least, most]) => Math.min(most, Math.max(least, x));
export const turnWindow = (pace = 1.4) => ({ near: within(pace * TURN_SECONDS[0], TURN_NEAR), far: within(pace * TURN_SECONDS[1], TURN_FAR) });
const AFTER = 130; // meters of the road past that corner that are looked at too
const BENT = 15; // meters: the road to the corner is about straight, or walking along it could look like turning
const APART = 60; // meters between two places in use
const LEADS = 35; // degrees: the street they would turn into goes toward the place, and not just away from here
const CLEAR = 45; // meters: somebody who keeps going never comes nearer than this, so they do not end up there without having turned
const LONG_WAY = 300; // meters from the corner, along the streets
const OFF_CORNER = 35; // meters from the corner, so that there is something to walk

// find(kinds): the nearest place of those kinds that a turn a little way ahead leads to, or null; kinds null is any. There is nothing to find unless they
// are on a street that comes to a corner soon, where it goes on and another street leads off: turning is going there, and straight on is not.
// course: the way they are going, in degrees. pace: meters a second. taken: places in use. keep(place): whether it may be used at all.
// The place comes with turn: { lat, lon, side, bearing, name }, the corner and the street to turn into, and course, the way the street goes to it.
export function sightFinder(pos, data, { course: going, pace = 1.4, taken = [], keep = () => true, roads = false } = {}) {
  const none = () => null;
  if (going == null) return none;
  const { near, far } = turnWindow(pace), ahead = roadAhead(pos, data.streets, going, far + AFTER);
  if (!ahead) return none;
  const start = ahead.path[0];
  const straight = (x) => ahead.path.slice(0, ahead.path.findIndex((p) => p.lat === x.lat && p.lon === x.lon) + 1).every((p) => metersFromPath(p, [start, x]) <= BENT);
  // A street with no name can only be told by being the next turn.
  const corners = ahead.crossings.map((x, i) => ({ ...x, turns: i ? x.turns.filter((t) => t.name) : x.turns })).filter((x) => x.on && x.turns.length && x.dist >= near && x.dist <= far && straight(x));
  if (!corners.length) return none;
  const reach = { min: NEAR_METERS, max: SIGHT_METERS + far };
  const free = [...candidates(pos, data, reach), ...(roads ? spotsAlongRoads(pos, data, reach) : [])]
    .filter((c) => keep(c) && metersFromPath(c, ahead.path) >= CLEAR && !taken.some((t) => (t.name && t.name === c.name && !c.along) || distanceMeters(t, c) < APART));
  const there = corners.flatMap((corner) => free.flatMap((c) => {
    const off = distanceMeters(corner, c);
    if (off < OFF_CORNER || off > SIGHT_METERS) return [];
    const way = bearingDegrees(corner, c), turn = corner.turns.filter((t) => angleBetween(t.bearing, way) <= LEADS).sort((a, b) => angleBetween(a.bearing, way) - angleBetween(b.bearing, way))[0];
    const course = bearingDegrees(start, corner), dist = distanceMeters(start, c);
    return turn ? [{ ...c, dist, course, angle: angleBetween(course, bearingDegrees(start, c)), side: turn.side, turn: { lat: corner.lat, lon: corner.lon, ...turn }, walk: corner.dist + off }] : [];
  })).sort((a, b) => a.walk - b.walk);
  // The way there really is by that street: it is the short one, and it is a short walk.
  const known = new Map(), byTurn = (c) => {
    if (known.has(c)) return known.get(c);
    const way = routeAlong(data.streets, c.turn, c), long = way && lengthOf(way);
    let i = 1, gone = 0; while (way && i < way.length - 1 && (gone += distanceMeters(way[i - 1], way[i])) < 30) i++;
    const yes = !!way && long <= LONG_WAY && angleBetween(bearingDegrees(c.turn, way[Math.min(i, way.length - 1)]), c.turn.bearing) <= LEADS;
    known.set(c, yes);
    return yes;
  };
  return (kinds) => there.find((c) => (!kinds || kinds.includes(c.kind)) && byTurn(c)) || null;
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
