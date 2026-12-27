// Coming back to a place where a scene has been told. Feed it each reading and the places told near here; it says what happened:
//   'back'    you had left it, and are 15 m nearer again;
//   'passed'  you came near, and are now 25 m further off than the nearest you came.
// Plain state, no phone, no page. Arriving is hasArrived in 30-pick-the-targets. What is new is watched in 66-watch-a-sighting.
import { distanceMeters } from './10-measure-the-ground.js';
import { MAX_ACCURACY } from './70-move-on.js';

const NEAR_METERS = 60;
export const PAST_METERS = 25;
export const BACK_METERS = 15;

// state: null to start. places: [{ thing, lat, lon }].
export function watchPlaces(state, fix, places) {
  const was = state || { by: {} };
  if (fix.accuracy > MAX_ACCURACY) return { state: was, events: [] };
  const past = Math.max(PAST_METERS, fix.accuracy || 0);
  const events = [];
  const by = {};
  for (const p of places) {
    const d = distanceMeters(fix, p);
    const t = { ...(was.by[p.thing] || { nearest: d, furthest: d, passed: true }) };
    if (t.passed) {
      t.furthest = Math.max(t.furthest, d);
      if (d <= t.furthest - BACK_METERS) { t.passed = false; t.nearest = d; events.push({ kind: 'back', option: p }); }
    } else {
      t.nearest = Math.min(t.nearest, d);
      if (t.nearest <= NEAR_METERS && d >= t.nearest + past) { t.passed = true; t.furthest = d; events.push({ kind: 'passed', option: p }); }
    }
    by[p.thing] = t;
  }
  return { state: { by }, events };
}
