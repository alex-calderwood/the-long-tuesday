// What the player did with their body: places arrived at, seen in passing, run past or turned back for, standing still, loops, changes of
// speed. Kept in the session (on the phone only) under session.walk, and read by the sifting (06). Pure: a reading in, a new walk out.
// events: { kind, at, key, place, name }. kind is one of EVENT_KINDS. path: a point every 25 m, for the shapes a walk makes.
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';

export const EVENT_KINDS = ['arrived', 'glimpsed', 'passed', 'turned back', 'returned', 'stood', 'looped', 'sped up'];
export const STAND_SECONDS = 120;
const STAND_METERS = 20; // a phone standing still wanders about this much
const POINT_METERS = 25;
const LOOP_METERS = 400; // walked since the last time here
const LOOP_CLOSE = 30;
const STRETCH = 8; // points: about 200 m
const MAX_POINTS = 600;

export const emptyWalk = () => ({ events: [], path: [], still: null });
export function walkOf(session) {
  const w = (session && session.walk) || {};
  return { events: Array.isArray(w.events) ? w.events : [], path: Array.isArray(w.path) ? w.path : [], still: w.still || null };
}
export const addEvent = (session, event) => { const w = walkOf(session); return { ...session, walk: { ...w, events: [...w.events, event] } }; };

const round5 = (x) => Math.round(x * 1e5) / 1e5;
const lastOf = (events, kind) => events.filter((e) => e.kind === kind).at(-1);

// Back within 30 m of a point of the path with at least 400 m walked since (and since the last loop was counted).
function closesLoop(path, since) {
  const here = path.at(-1);
  let walked = 0;
  for (let i = path.length - 2; i >= 0 && path[i].t >= since; i--) {
    walked += distanceMeters(path[i], path[i + 1]);
    if (walked >= LOOP_METERS && distanceMeters(path[i], here) <= LOOP_CLOSE) return true;
  }
  return false;
}
function spedUp(path) {
  if (path.length < STRETCH * 2 + 1) return false;
  const speed = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += distanceMeters(pts[i - 1], pts[i]); return d / ((pts.at(-1).t - pts[0].t) / 1000); };
  const before = speed(path.slice(-2 * STRETCH - 1, -STRETCH)), now = speed(path.slice(-STRETCH - 1));
  return before >= 0.5 && now >= 1.5 * before && now >= 1.8;
}

// fix: { lat, lon, t, accuracy }, t in milliseconds. startedAt: when the session began, so events carry the time since.
export function addReading(walk, fix, startedAt = 0) {
  if (fix.accuracy > 50) return walk;
  const w = { events: walk.events, path: walk.path, still: walk.still };
  const log = (kind) => { w.events = [...w.events, { kind, at: fix.t - startedAt }]; };
  if (!w.still || distanceMeters(w.still, fix) > STAND_METERS) w.still = { lat: round5(fix.lat), lon: round5(fix.lon), since: fix.t, told: false };
  else if (!w.still.told && fix.t - w.still.since >= STAND_SECONDS * 1000) { w.still = { ...w.still, told: true }; log('stood'); }
  const last = w.path.at(-1);
  if (last && distanceMeters(last, fix) < POINT_METERS) return w;
  w.path = [...w.path, { lat: round5(fix.lat), lon: round5(fix.lon), t: fix.t }].slice(-MAX_POINTS);
  const loop = lastOf(w.events, 'looped'), fast = lastOf(w.events, 'sped up');
  if (closesLoop(w.path, loop ? loop.at + startedAt : -Infinity)) log('looped');
  // Said once for a change of speed: not again until the stretch it was seen in is behind.
  if ((!fast || w.path.at(-2 * STRETCH - 1)?.t > fast.at + startedAt) && spedUp(w.path)) log('sped up');
  return w;
}
