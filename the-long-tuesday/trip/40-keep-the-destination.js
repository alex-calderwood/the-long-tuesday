// Where the player said they are going, with any stops on the way: the next of those places is one of the ways on the screen for the whole
// walk, and all of it is kept in the saved game. A trip is { dest }, or with stops { dest, stops: [places in order], reached: how many are
// behind you }. A loop is a trip whose destination is its start, marked home: true; away: true once you have been well away from it.
import { distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';
import { hasArrived } from '../navigation/30-pick-the-targets.js';
import { MAX_ACCURACY } from '../navigation/70-move-on.js';

export const DEST = '@destination'; // the way that is the destination: never a storylet
export const STOP = '@stop'; // the way that is the next stop: never a storylet either
export const CLEAR_OF_DEST = 80; // meters: a place this close to the destination or a stop ahead is not used as well
export const FAR_METERS = 8000; // further than this in a straight line is too far to walk
export const HERE_METERS = 50; // closer than this, you are there already
export const AWAY_METERS = 100; // a loop offers the way home only after you have been this far from it

// A place as it is said on the way: home is somewhere to go back to.
export const destWay = (pos, dest) => ({ thing: DEST, fit: true, kind: 'dest', ...(dest.home ? { home: true } : {}), name: dest.home ? `Back to ${dest.name}` : dest.name, lat: dest.lat, lon: dest.lon, dist: distanceMeters(pos, dest), bearing: bearingDegrees(pos, dest) });

const stopsOf = (trip) => (trip && trip.stops) || [];
export const stopsAhead = (trip) => stopsOf(trip).slice(trip.reached || 0);
export const nameAhead = (p) => (p.home ? `back to ${p.name}` : p.name);
// Every place still to walk to, in order: the stops not yet reached, then the destination.
export const placesAhead = (trip) => [...stopsAhead(trip), trip.dest];
// The straight lines still to walk: from where you are to the next place, and on from place to place.
export const legsAhead = (pos, trip) => placesAhead(trip).map((to, i, all) => ({ from: i ? all[i - 1] : pos, to, meters: distanceMeters(i ? all[i - 1] : pos, to) }));
export const metersAhead = (pos, trip) => legsAhead(pos, trip).reduce((sum, l) => sum + l.meters, 0);

// The next place as a way on the screen, or null: home is not offered until every stop is behind you and you have been away from it. A stop
// also says its number, what comes after it, and the places after it, for the map and for the distance in all.
export function nextWay(pos, trip) {
  const [next, ...later] = placesAhead(trip);
  if (!later.length) return next.home && !trip.away ? null : destWay(pos, next);
  const n = (trip.reached || 0) + 1;
  return { ...destWay(pos, next), thing: STOP, kind: 'stop', n, of: trip.stops.length, then: nameAhead(later[0]),
    later: later.map((p, i) => ({ name: p.name, lat: p.lat, lon: p.lon, ...(i === later.length - 1 ? { kind: 'dest' } : { kind: 'stop', n: n + 1 + i }) })) };
}
// The loop once you have been well away from its start, or null when nothing changes. A reading too unsure to use says nothing.
export function armedHome(pos, trip, accuracy) {
  if (!trip || !trip.dest.home || trip.away || accuracy > MAX_ACCURACY || distanceMeters(pos, trip.dest) <= AWAY_METERS) return null;
  return { ...trip, away: true };
}

// The meters over every leg still ahead, from the way that is the next stop: to it, and on through the places after it. Kept live by its dist.
export const metersInAll = (way) => way.dist + [way, ...way.later].reduce((sum, p, i, all) => sum + (i ? distanceMeters(all[i - 1], p) : 0), 0);

// The trip with its next stop behind you, or null when you are not there. after: how many scenes had been played by then, so that the
// menu can list it in its place. Only the next stop is looked at, so none is reached twice or passed over.
export function reachedStop(pos, trip, accuracy, after = 0) {
  if (!trip || !stopsAhead(trip).length) return null;
  const i = trip.reached || 0;
  if (!hasArrived(pos, trip.stops[i], accuracy)) return null;
  return { ...trip, reached: i + 1, stops: trip.stops.map((p, n) => (n === i ? { ...p, after } : p)) };
}

// Why a leg cannot be walked: 'far', 'here' (arriving would come at once), or null.
export function whyNot(pos, dest) {
  if (!pos || !dest) return null;
  const meters = distanceMeters(pos, dest);
  return meters > FAR_METERS ? 'far' : meters < HERE_METERS ? 'here' : null;
}

// kind: what kind of place it is (green, books), when the map or the address lookup says. The opening is picked by it.
export const placeKept = (p) => ({ name: String(p.name), lat: p.lat, lon: p.lon, ...(p.kind && p.kind !== 'dest' ? { kind: String(p.kind) } : {}), ...(p.home ? { home: true } : {}) });
export const newTrip = (dest, stops = []) => ({ dest: placeKept(dest), ...(stops.length ? { stops: stops.map(placeKept), reached: 0 } : {}) });

// A trip from a save. Saves from before 2026-12-26 also carry a time to arrive by, which is let go. A loop (a time and no destination) had
// the starting point as its destination, so it carries on as a walk with no destination. A stop that is broken is dropped.
export const isPlace = (p) => !!p && typeof p.lat === 'number' && typeof p.lon === 'number' && typeof p.name === 'string';
export function upgradeTrip(t) {
  const d = t && typeof t === 'object' && t.dest;
  if (!d || typeof d.lat !== 'number' || typeof d.lon !== 'number' || t.loop) return null;
  const all = Array.isArray(t.stops) ? t.stops : [], stops = all.filter(isPlace);
  const away = d.home && t.away ? { away: true } : {};
  if (!stops.length) return { ...newTrip(d), ...away };
  const reached = Math.min(stops.length, all.slice(0, Math.max(0, t.reached || 0)).filter(isPlace).length);
  return { dest: placeKept(d), stops: stops.map((p) => ({ ...placeKept(p), ...(typeof p.after === 'number' ? { after: p.after } : {}) })), reached, ...away };
}
