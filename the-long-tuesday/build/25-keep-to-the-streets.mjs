// For the headless walks: the real streets of New York from the map tiles, and paths that keep to them, as a person would. A Sighting only
// comes up just in front of a corner, so a walk in a straight line through the buildings would never see one.
import { existsSync, readFileSync } from 'node:fs';
import { decodeTile, mergeTiles, tilesInBox } from '../navigation/20-read-the-tiles.js';
import { distanceMeters, stepToward } from '../navigation/10-measure-the-ground.js';
import { roadAhead, routeAlong, wander } from '../navigation/34-follow-the-streets.js';

const TILES = new URL('../map/tiles/', import.meta.url);
export function streetsAround(points, meters = 2500) {
  const files = tilesInBox(points, meters).map((k) => new URL(`${k}.json`, TILES)).filter((f) => existsSync(f));
  const { streets } = mergeTiles(files.map((f) => decodeTile(JSON.parse(readFileSync(f)))));
  return {
    to: (from, place) => routeAlong(streets, from, place) || [place],
    // Cut off at `meters`, where wander goes on to the end of the block.
    onward: (from, bearing, meters = 1500) => { const path = wander(streets, from, bearing, meters), out = []; let at = from, left = meters; for (const p of path) { const d = distanceMeters(at, p); if (d >= left) return [...out, stepToward(at, p, left)]; out.push(p); left -= d; at = p; } return out; },
    // By the corner a Sighting is seen from, into the street that leads to it.
    turnTo: (s) => [s.turn, ...(routeAlong(streets, s.turn, s) || [s])],
    // Straight on past that corner.
    past: (from, s, meters = 330) => roadAhead(from, streets, s.course, meters).path,
  };
}
// The points of a path, `meters` apart.
export function steps(from, path, meters) {
  const out = []; let pos = from, left = meters;
  for (const p of path) {
    for (let d = distanceMeters(pos, p); d >= left; d = distanceMeters(pos, p)) { pos = stepToward(pos, p, left); out.push(pos); left = meters; }
    left -= distanceMeters(pos, p); pos = p;
  }
  return path.length ? [...out, pos] : out;
}
