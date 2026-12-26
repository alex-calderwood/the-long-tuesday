// Every place in reach, not only the three the game offers: named places first, then street corners, then (on live map) spots along named
// roads and trails, until there are a few hundred. The same rule everywhere; how much there is depends on the map. Pure.
import { distanceMeters } from './10-measure-the-ground.js';
import { candidates, spotsAlongRoads, MAX_RADIUS } from './30-pick-the-targets.js';

export const MOST_PLACES = 300;
export const ENOUGH_PLACES = 200; // fewer than this and the page looks farther out
const NAMED_SHARE = 200; // so corners get a part where there are thousands of shops
const TWICE_METERS = 150; // the same name this close is the same place
const APART_METERS = { corner: 80, road: 250 };

export function placesNearby(pos, data, { max = MAX_RADIUS, most = MOST_PLACES, roads = false } = {}) {
  const all = candidates(pos, data, { min: 60, max });
  const out = [];
  const take = (list, upTo, clash) => { for (const c of list) { if (out.length >= upTo) return; if (!out.some((o) => clash(o, c))) out.push(c); } };
  const apart = (meters) => (o, c) => distanceMeters(o, c) < meters;
  const corners = all.filter((c) => c.kind === 'corner'), named = all.filter((c) => c.kind !== 'corner');
  const same = (o, c) => o.name === c.name && distanceMeters(o, c) < TWICE_METERS;
  take(named, Math.min(most, Math.max(NAMED_SHARE, most - corners.length)), same);
  take(corners, most, apart(APART_METERS.corner));
  if (roads) take(spotsAlongRoads(pos, data, { max }), most, apart(APART_METERS.road));
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}
