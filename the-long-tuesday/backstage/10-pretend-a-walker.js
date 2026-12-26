// A pretend walker for the test walk: a position that moves as told and reads like the phone's own readings.
import { distanceMeters, bearingDegrees, stepToward, angleBetween } from '../navigation/10-measure-the-ground.js';

// Where a simulated walk starts when the browser will not say where it is. The strip says that it is only a sample.
export const SAMPLE = { lat: 40.7308, lon: -73.9973, name: 'Washington Square, New York' };
export const SPEEDS = [1.4, 2.5, 3.5];
const METERS_PER_DEGREE = 111195;

const ahead = (p, bearing, meters) => ({
  lat: p.lat + (meters * Math.cos((bearing * Math.PI) / 180)) / METERS_PER_DEGREE,
  lon: p.lon + (meters * Math.sin((bearing * Math.PI) / 180)) / (METERS_PER_DEGREE * Math.cos((p.lat * Math.PI) / 180)),
});

// The direction furthest from every way.
function clearBearing(pos, ways, otherwise) {
  if (!ways.length) return otherwise;
  const toWays = ways.map((w) => bearingDegrees(pos, w));
  let best = otherwise, most = -1;
  for (let b = 0; b < 360; b += 5) {
    const gap = Math.min(...toWays.map((t) => angleBetween(b, t)));
    if (gap > most) { most = gap; best = b; }
  }
  return best;
}

export function makeWalker(start = SAMPLE) {
  let pos = { lat: start.lat, lon: start.lon };
  let speed = SPEEDS[0];
  let walking = false;
  let target = null; // walk to it, and stop there
  let bearing = 180;
  return {
    place(p) { pos = { lat: p.lat, lon: p.lon }; },
    setSpeed(v) { speed = v; },
    toward(i, ways) { const w = ways[i]; if (!w) return; target = { lat: w.lat, lon: w.lon }; bearing = bearingDegrees(pos, target); walking = true; },
    away(ways) { target = null; bearing = clearBearing(pos, ways, bearing); walking = true; },
    stand() { walking = false; target = null; },
    get walking() { return walking; },
    // seconds of walking, then a reading as the phone would give it.
    tick(seconds) {
      if (walking) {
        const meters = speed * seconds;
        if (target && distanceMeters(pos, target) > meters) { bearing = bearingDegrees(pos, target); pos = stepToward(pos, target, meters); }
        else if (target) { pos = target; target = null; walking = false; }
        else pos = ahead(pos, bearing, meters);
      }
      return { latitude: pos.lat, longitude: pos.lon, accuracy: 5, speed: walking ? speed : 0, heading: walking ? bearing : null };
    },
  };
}

// A clock that can run faster than the real one. Changing the factor never makes it jump.
export function makeClock(real) {
  let factor = 1, from = real(), at = from;
  const now = () => at + (real() - from) * factor;
  return { now, setFactor(f) { at = now(); from = real(); factor = f; }, get factor() { return factor; } };
}
