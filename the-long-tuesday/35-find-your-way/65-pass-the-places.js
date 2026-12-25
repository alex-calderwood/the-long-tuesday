// Running past a place, and turning back for it. Feed it each reading and the places that matter now; it says what happened:
//   'glimpse' within about 60 m, and not on the way in: your course misses it, you have stopped short, or it is already falling behind;
//   'passed'  it was that near and is now 25 m further off than the nearest you came;
//   'back'    you had passed it and are 15 m nearer again.
// Plain state, no phone, no page. Arriving is hasArrived in 30-pick-the-targets.
import { distanceMeters, bearingDegrees, angleBetween } from './10-measure-the-ground.js';
import { MOVING } from './40-judge-the-leg.js';
import { MAX_ACCURACY } from './70-move-on.js';
import { arrivalRadius } from './30-pick-the-targets.js';

export const GLIMPSE_METERS = 60;
export const PAST_METERS = 25;
export const BACK_METERS = 15;
const COURSE_METERS = 3; // a step long enough to say which way you are going
const BEHIND_METERS = 5;

// state: null to start. places: [{ thing, lat, lon, passed? }]; passed says it starts out as run past already.
export function watchPlaces(state, fix, places) {
  const was = state || { last: null, course: null, by: {} };
  if (fix.accuracy > MAX_ACCURACY) return { state: was, events: [] };
  const step = was.last ? distanceMeters(was.last, fix) : 0;
  const moved = !was.last || step >= COURSE_METERS;
  const course = was.last && moved ? bearingDegrees(was.last, fix) : was.course;
  const standing = typeof fix.speed === 'number' && fix.speed < MOVING;
  const past = Math.max(PAST_METERS, fix.accuracy || 0);
  const events = [];
  const by = {};
  for (const p of places) {
    const d = distanceMeters(fix, p);
    const t = { ...(was.by[p.thing] || { nearest: d, furthest: d, passed: !!p.passed, glimpsed: !!p.passed }) };
    if (t.passed) {
      t.furthest = Math.max(t.furthest, d);
      if (d <= t.furthest - BACK_METERS) { t.passed = false; t.nearest = d; events.push({ kind: 'back', option: p }); }
    } else {
      t.nearest = Math.min(t.nearest, d);
      const near = t.nearest <= GLIMPSE_METERS;
      const angle = course == null ? null : angleBetween(course, bearingDegrees(fix, p));
      const misses = angle != null && angle < 90 && d * Math.sin((angle * Math.PI) / 180) > arrivalRadius(fix.accuracy);
      if (!t.glimpsed && near && (misses || standing || d >= t.nearest + BEHIND_METERS)) { t.glimpsed = true; events.push({ kind: 'glimpse', option: p }); }
      if (near && d >= t.nearest + past) { t.passed = true; t.furthest = d; events.push({ kind: 'passed', option: p }); }
    }
    by[p.thing] = t;
  }
  return { state: { last: moved ? { lat: fix.lat, lon: fix.lon } : was.last, course, by }, events };
}
export const isPassed = (state, thing) => !!(state && state.by[thing] && state.by[thing].passed);
