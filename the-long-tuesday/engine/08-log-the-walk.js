// What the player did with their body: places arrived at, seen in passing, run past or turned back for, standing still, loops, changes of
// speed. Kept in the session (on the phone only) under session.walk, and read by the sifting (06). Pure: a reading in, a new walk out.
// meters: how far they have walked, a point of the path at a time. events: { kind, at, key, place, name }. kind is one of EVENT_KINDS. path: a point every 25 m, for the shapes a walk makes.
import { distanceMeters, bearingDegrees, angleBetween } from '../navigation/10-measure-the-ground.js';

export const EVENT_KINDS = ['arrived', 'glimpsed', 'passed', 'turned back', 'returned', 'stood', 'looped', 'sped up'];
export const STAND_SECONDS = 120;
const STAND_METERS = 20; // a phone standing still wanders about this much
const POINT_METERS = 25;
const LOOP_METERS = 400; // walked since the last time here
const LOOP_CLOSE = 30;
const STRETCH = 8; // points: about 200 m
const MAX_POINTS = 600;

export const emptyWalk = () => ({ events: [], path: [], still: null, meters: 0 });
export function walkOf(session) {
  const w = (session && session.walk) || {};
  const path = Array.isArray(w.path) ? w.path : [];
  return { events: Array.isArray(w.events) ? w.events : [], path, still: w.still || null, meters: typeof w.meters === 'number' ? w.meters : path.reduce((sum, p, i) => sum + (i ? distanceMeters(path[i - 1], p) : 0), 0) };
}
export const addEvent = (session, event) => { const w = walkOf(session); return { ...session, walk: { ...w, events: [...w.events, event] } }; };

const round5 = (x) => Math.round(x * 1e5) / 1e5;
// The way they are going, from where they were at least `meters` ago. null before that.
export function courseOf(session, pos, meters = 20) { const p = walkOf(session).path.findLast((x) => distanceMeters(x, pos) >= meters); return p ? bearingDegrees(p, pos) : null; }
// The same, but null while they may just have turned a corner: over a longer stretch, or by the phone's own heading, it is another way. Then
// nothing should be said about what is ahead, because that would be ahead on the street they have left.
export function steadyCourse(session, pos, heading = null) {
  const now = courseOf(session, pos), longer = courseOf(session, pos, 45);
  const other = (way, most) => way != null && angleBetween(way, now) > most;
  return now == null || other(longer, 25) || other(heading, 35) ? null : now;
}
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
  const w = { events: walk.events, path: walk.path, still: walk.still, meters: walk.meters || 0 };
  const log = (kind) => { w.events = [...w.events, { kind, at: fix.t - startedAt }]; };
  if (!w.still || distanceMeters(w.still, fix) > STAND_METERS) w.still = { lat: round5(fix.lat), lon: round5(fix.lon), since: fix.t, told: false };
  else if (!w.still.told && fix.t - w.still.since >= STAND_SECONDS * 1000) { w.still = { ...w.still, told: true }; log('stood'); }
  const last = w.path.at(-1);
  if (last && distanceMeters(last, fix) < POINT_METERS) return w;
  if (last) w.meters += distanceMeters(last, fix);
  w.path = [...w.path, { lat: round5(fix.lat), lon: round5(fix.lon), t: fix.t }].slice(-MAX_POINTS);
  const loop = lastOf(w.events, 'looped'), fast = lastOf(w.events, 'sped up');
  if (closesLoop(w.path, loop ? loop.at + startedAt : -Infinity)) log('looped');
  // Said once for a change of speed: not again until the stretch it was seen in is behind.
  if ((!fast || w.path.at(-2 * STRETCH - 1)?.t > fast.at + startedAt) && spedUp(w.path)) log('sped up');
  return w;
}
