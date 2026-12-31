// Routes to suggest, from the places of the player's own earlier walks on this device. Pure.
// A chain's score is log((count + 1) / (the average count of chains as long as it + 1)): each length has its own usual count, so a chain is
// measured against its own length, and one inside a longer chain walked nearly as often is left out, as the longer one says it all.
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { isPlace, FAR_METERS } from './40-keep-the-destination.js';
import { MOST_PLACES } from './50-lay-out-the-route.js';

export const MOST_ROUTES = 100;
const LONGEST = 5, SHOWN = 4, SAME_METERS = 40, NEARLY = 0.9;
export const samePlace = (a, b) => a.name === b.name && distanceMeters(a, b) <= SAME_METERS;

// What is stored: { v: 1, routes: [[place]] }, the newest last. Anything else is no history.
export const readRoutes = (saved) => (saved && saved.v === 1 && Array.isArray(saved.routes)
  ? saved.routes.map((r) => (Array.isArray(r) ? r.filter(isPlace) : [])).filter((r) => r.length) : []);
export function addRoute(saved, places) {
  if (!places.length) return saved;
  const route = places.map(({ name, lat, lon, kind }) => ({ name, lat, lon, ...(kind ? { kind } : {}) }));
  return { v: 1, routes: [...readRoutes(saved), route].slice(-MOST_ROUTES) };
}

// Every chain worth offering, the best first: { places, count, last (the newest walk that had it), score }.
export function ranked(routes) {
  const known = []; // one of each place, as it was last seen
  const idOf = (p) => {
    let i = known.findIndex((k) => samePlace(k, p));
    if (i < 0) i = known.length;
    known[i] = p;
    return i;
  };
  const chains = new Map(); // 'id,id' -> chain
  routes.forEach((route, last) => {
    const ids = route.map(idOf);
    for (let n = 1; n <= LONGEST; n++) for (let i = 0; i + n <= ids.length; i++) {
      const key = ids.slice(i, i + n).join(), c = chains.get(key) || { ids: ids.slice(i, i + n), count: 0 };
      chains.set(key, { ...c, count: c.count + 1, last });
    }
  });
  const all = [...chains.values()];
  const usual = [];
  for (let n = 1; n <= LONGEST; n++) { const of = all.filter((c) => c.ids.length === n); usual[n] = of.reduce((sum, c) => sum + c.count, 0) / (of.length || 1); }
  // Each chain says of the shorter ones inside it whether they are still needed: a look at its own parts, not at every other chain.
  const covered = new Set();
  for (const { ids, count } of all) for (let n = 1; n < ids.length; n++) for (let i = 0; i + n <= ids.length; i++) {
    const key = ids.slice(i, i + n).join();
    if (count >= NEARLY * chains.get(key).count) covered.add(key);
  }
  return all.filter((c) => !covered.has(c.ids.join()))
    .map(({ ids, count, last }) => ({ places: ids.map((i) => known[i]), count, last, score: Math.log((count + 1) / (usual[ids.length] + 1)) }))
    .sort((a, b) => b.score - a.score || b.places.length - a.places.length || b.last - a.last);
}

// The ones to show under the field. places: the route so far. here: where the player is, or null. Typing keeps those with a name that matches.
export function suggest(routes, { places, here, query }) {
  const from = places.at(-1) || here, typed = String(query || '').trim().toLowerCase();
  return ranked(routes).filter((c) => !c.places.some((p) => places.some((q) => samePlace(p, q)))
    && !(from && distanceMeters(from, c.places[0]) > FAR_METERS)
    && places.length + c.places.length <= MOST_PLACES
    && (!typed || c.places.some((p) => p.name.toLowerCase().includes(typed)))).slice(0, SHOWN);
}
