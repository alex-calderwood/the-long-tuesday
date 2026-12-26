// Where the player said they are going: one of the ways on the screen for the whole walk, and kept in the saved game.
import { distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';

export const DEST = '@destination'; // the way that is the destination: never a storylet
export const CLEAR_OF_DEST = 80; // meters: a place this close to the destination is not used as well
export const FAR_METERS = 8000; // further than this in a straight line is too far to walk
export const HERE_METERS = 50; // closer than this, you are there already

export const destWay = (pos, dest) => ({ thing: DEST, fit: true, kind: 'dest', name: dest.name, lat: dest.lat, lon: dest.lon, dist: distanceMeters(pos, dest), bearing: bearingDegrees(pos, dest) });

// Why a walk cannot go there: 'far', 'here' (arriving would end the walk at once), or null.
export function whyNot(pos, dest) {
  if (!pos || !dest) return null;
  const meters = distanceMeters(pos, dest);
  return meters > FAR_METERS ? 'far' : meters < HERE_METERS ? 'here' : null;
}

// kind: what kind of place it is (green, books), when the map or the address lookup says. The opening is picked by it.
export const newTrip = (dest) => ({ dest: { name: String(dest.name), lat: dest.lat, lon: dest.lon, ...(dest.kind && dest.kind !== 'dest' ? { kind: String(dest.kind) } : {}) } });

// A trip from a save. Saves from before 2026-12-26 also carry a time to arrive by, which is let go. A loop (a time and no destination) had
// the starting point as its destination, so it carries on as a walk with no destination.
export function upgradeTrip(t) {
  const d = t && typeof t === 'object' && t.dest;
  if (!d || typeof d.lat !== 'number' || typeof d.lon !== 'number' || t.loop) return null;
  return newTrip(d);
}
