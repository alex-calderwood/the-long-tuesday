// The route chosen before a walk: the places in order, and whether it comes back to where it started. With your location the walk starts where
// you are; without it, at the first place. Pure. A leg is the straight line from one place to the next.
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { whyNot, isPlace, placeKept } from './40-keep-the-destination.js';

export const MOST_PLACES = 10;
export const canOneWay = ({ shared, places }) => places.length >= (shared ? 1 : 2);
// What the walk will be: one way only when that was chosen and can be.
export const loopNow = ({ shared, places, loop }) => loop || !canOneWay({ shared, places });
export const meters = (legs) => legs.reduce((sum, l) => sum + l.meters, 0);

// here: where you are, when the location is shared. A loop with no places has no legs, and nor has a route with nowhere to measure from.
export function routeLegs({ here, shared, places, loop }) {
  const [start, visits] = shared ? [here && { name: null, lat: here.lat, lon: here.lon }, places] : [places[0], places.slice(1)];
  if (!start || !visits.length) return [];
  const points = [start, ...visits, ...(loop ? [{ ...start, name: shared ? 'the start' : start.name, home: true }] : [])];
  return points.slice(1).map((to, i) => ({ from: points[i], to, meters: distanceMeters(points[i], to) }));
}
// The first leg that cannot be walked, and why: { why: 'far' or 'here', leg }, or null. A long route is fine; one long leg is not.
export function routeTrouble(legs) {
  for (const leg of legs) { const why = whyNot(leg.from, leg.to); if (why) return { why, leg }; }
  return null;
}
// The trip for the walk, { dest, stops }, or null when there is none: with no location and no place.
export function planTrip({ here, shared, places, loop }) {
  if (shared ? !here && loopNow({ shared, places, loop }) : !places.length) return null;
  if (!loopNow({ shared, places, loop })) return { dest: places.at(-1), stops: places.slice(shared ? 0 : 1, -1) };
  const home = shared ? { name: 'the start', lat: here.lat, lon: here.lon } : places[0];
  return { dest: { ...home, home: true }, stops: places.slice(shared ? 0 : 1) };
}
// Each place with the mark it has: the start of a walk with no location, a numbered stop, or the destination at the end of one way.
export function marked({ shared, places, loop }) {
  const oneWay = !loopNow({ shared, places, loop });
  return places.map((p, i) => (!shared && i === 0 ? { ...p, kind: 'start' } : oneWay && i === places.length - 1 ? { ...p, kind: 'dest' } : { ...p, kind: 'stop', n: shared ? i + 1 : i }));
}

// How many places may change places: not the start, and not the destination of a one way walk.
const freeCount = ({ shared, places, loop }) => places.length - (shared ? 0 : 1) - (loop ? 0 : 1);
// From this many on, another order can be shorter.
export const orderCanMatter = (route) => freeCount(route) >= (loopNow(route) ? 3 : 2);
// The places in the shortest order, tried exactly (Held-Karp): the start stays, and one way the destination too. A loop is as long either
// way round, so it goes the way that leaves the longer end for home.
export function bestOrder(route) {
  const { here, shared, places } = route, loop = loopNow(route);
  const head = shared ? [] : places.slice(0, 1), tail = loop ? [] : places.slice(-1), free = places.slice(head.length, places.length - tail.length);
  const start = shared ? here : places[0], end = loop ? start : tail[0];
  if (!start || free.length < 2) return places;
  const n = free.length, apart = free.map((a) => free.map((b) => distanceMeters(a, b)));
  const cost = Array.from({ length: 1 << n }, () => Array(n).fill(Infinity)), from = cost.map(() => Array(n).fill(-1));
  free.forEach((p, i) => { cost[1 << i][i] = distanceMeters(start, p); });
  for (let set = 1; set < 1 << n; set++) for (let i = 0; i < n; i++) {
    if (cost[set][i] === Infinity) continue;
    for (let j = 0; j < n; j++) {
      const with_ = set | (1 << j), d = cost[set][i] + apart[i][j];
      if (with_ !== set && d < cost[with_][j]) { cost[with_][j] = d; from[with_][j] = i; }
    }
  }
  const all = (1 << n) - 1;
  let last = 0;
  for (let i = 1; i < n; i++) if (cost[all][i] + distanceMeters(free[i], end) < cost[all][last] + distanceMeters(free[last], end)) last = i;
  const order = [];
  for (let set = all, i = last; i >= 0; [set, i] = [set & ~(1 << i), from[set][i]]) order.unshift(free[i]);
  if (loop && distanceMeters(start, order[0]) > distanceMeters(start, order.at(-1))) order.reverse();
  return [...head, ...order, ...tail];
}

// The route kept on the phone. One saved before there were routes held one destination: that is one place, and a loop as any new route is.
export function readDraft(saved) {
  if (!saved || typeof saved !== 'object') return null;
  if (Array.isArray(saved.places)) return { places: saved.places.filter(isPlace).slice(0, MOST_PLACES).map(placeKept), loop: saved.loop !== false };
  return isPlace(saved.dest) ? { places: [placeKept(saved.dest)], loop: true } : null;
}
