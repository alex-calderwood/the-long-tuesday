// A pretend walker for the test walk: a position that moves as told and reads like the phone's own readings.
import { distanceMeters, bearingDegrees, stepToward, angleBetween } from '../navigation/10-measure-the-ground.js';
import { roadAhead, routeAlong, wander } from '../navigation/34-follow-the-streets.js';

// Where a simulated walk starts when the browser will not say where it is. The strip says that it is only a sample.
export const SAMPLE = { lat: 40.7308, lon: -73.9973, name: 'Washington Square, New York' };
// Meters a second, and what somebody going that fast is doing.
export const PACES = [[0.9, 'Stroll'], [1.4, 'Walk'], [1.8, 'Fast walk'], [2.2, 'Slow jog'], [2.6, 'Jog'], [3, 'Easy run'], [3.5, 'Run'], [4.5, 'Fast run'], [6, 'Sprint']];
export const SPEEDS = PACES.map(([v]) => v);
export const FIRST_SPEED = 1.4;
export const TIMES = [1, 2, 5, 10, 15]; // how many times as fast time can run while walking
const METERS_PER_DEGREE = 111195;
const PAST = 60; // meters straight on after a corner, so that keeping going is what it looks like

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

// streets: () => the streets of the map around, or null while there are none. It keeps to them, as a person would, and without any it goes straight.
const STRAY = 150; // meters: further than this from the last street, the map ends here, and the way is looked up again further on
export function makeWalker(start = SAMPLE, { streets = () => null } = {}) {
  let pos = { lat: start.lat, lon: start.lon };
  let speed = FIRST_SPEED;
  let walking = false;
  let target = null; // walk to it, and stop there
  let bearing = 180, wanted = 180; // the way it is going, and the way it would like to go
  let named = '';
  let before = null; // what it was walking to when it last stood still
  let path = []; // the points still to walk
  const plan = () => {
    const s = streets();
    if (!s || !s.length) return [];
    if (!target) return wander(s, pos, wanted) || [];
    const way = routeAlong(s, pos, target) || [], end = way.at(-2);
    return end && distanceMeters(end, target) > STRAY ? way.slice(0, -1).filter((p) => distanceMeters(p, pos) > 1) : way;
  };
  const step = (to, meters) => { const d = distanceMeters(pos, to); if (d > 0.5) bearing = bearingDegrees(pos, to); if (d <= meters) { pos = { lat: to.lat, lon: to.lon }; return meters - d; } pos = stepToward(pos, to, meters); return 0; };
  return {
    place(p) { pos = { lat: p.lat, lon: p.lon }; path = []; },
    setSpeed(v) { speed = v; },
    // turn: the corner to go by, for something seen just in front of it.
    toward(i, ways, turn = null) {
      const w = ways[i]; if (!w) return;
      target = { lat: w.lat, lon: w.lon }; named = w.name || ''; walking = true;
      const s = streets(), on = turn && s && routeAlong(s, turn, target);
      path = on ? [{ lat: turn.lat, lon: turn.lon }, ...on] : [];
      if (!path.length) bearing = bearingDegrees(pos, target);
    },
    away(ways) { target = null; path = []; bearing = wanted = clearBearing(pos, ways, bearing); walking = true; },
    // Walks on the way a direction says.
    head(way) { target = null; path = []; bearing = wanted = way; walking = true; },
    stand() { if (walking) before = { target, named }; walking = false; target = null; },
    // Goes on the way it was going, to the same place if there was one. past: a corner to go straight on at first.
    goOn(past = null) {
      if (walking) return;
      ({ target, named } = before || { target: null, named: '' }); walking = true; path = [];
      const s = streets(), on = past && s && roadAhead(pos, s, bearing, distanceMeters(pos, past) + PAST);
      if (on) path = on.path.slice(1);
    },
    get walking() { return walking; },
    // What it is doing now: { what: 'stand' | 'away' | 'toward', name and place of what it walks to, speed }.
    get doing() { return !walking ? { what: 'stand', speed: 0 } : target ? { what: 'toward', name: named, ...target, speed } : { what: 'away', speed }; },
    // seconds of walking, then a reading as the phone would give it.
    tick(seconds) {
      let left = walking ? speed * seconds : 0;
      for (let i = 0; left > 0 && walking && i < 200; i++) {
        if (!path.length) path = plan();
        if (path.length) { left = step(path[0], left); if (left > 0 || distanceMeters(pos, path[0]) < 0.5) path.shift(); if (target && distanceMeters(pos, target) < 0.5) { target = null; path = []; walking = false; } }
        else if (target) { left = step(target, left); if (distanceMeters(pos, target) < 0.5) { target = null; walking = false; } }
        else { pos = ahead(pos, bearing, left); left = 0; }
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
