// When an arc begins. The game keeps three spots: real places near the player where a storylet waits. They start empty, and the player
// hears of one only when its hook is told. A hook is the text that first brings up an arc: "## hook" in its story.md, or else the title
// (promise) of its first storylet. What fills an empty spot:
//   an arc under way    its next storylet, straight away;
//   why they set out    the first storylet of an arc the opening opened, or that such an arc opened in turn, once they are on their way;
//   a hook at its place (water, a library) when such a place is close and the player is half hungry; so does a storylet that has noticed something;
//   a hook anywhere     ("begins: anywhere" in story.md) one at random, when the player is hungry.
// Hunger grows with the minutes since anything new, and faster with each empty spot. 1 is hungry. Pure. State: session.spots, session.seenAt.
import { offerFor, available, beatOf, storyOf } from './30-play-the-session.js';
import { arcsOfTheWalk } from './76-pick-the-opening.js';
import { TURN_BACK_METERS, noteTold } from './32-keep-the-places.js';
import { walkOf } from './08-log-the-walk.js';
import { sayNow } from './44-choose-the-words.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

export const SPOTS = 3;
export const FULL_WAIT_MINUTES = 6; // to be hungry with no spot empty; with all three empty, a quarter of it
export const HALF = 0.5;
export const CLOSE_METERS = 150; // a hook at its place comes up this near to one
export const HUNGRY_METERS = 500; // how far a hungry player is sent
export const NEXT_METERS = 1400; // how far off the next storylet of an arc under way may be
export const ON_THE_WAY_METERS = 60; // a walk starts with the destination alone; what it is about comes up after this much of it
export const LEAVE_METERS = 800; // a spot further behind than this is let go
export const BEGINS = ['at its place', 'anywhere'];

export const spotsOf = (session) => (session && session.spots) || [];
export const emptySpots = (session) => Math.max(0, SPOTS - spotsOf(session).length);
export const minutesSince = (session, now) => Math.max(0, now - (session.seenAt ?? session.startedAt ?? now)) / 60000;
export const hungerOf = (session, now = Date.now()) => (minutesSince(session, now) * (1 + emptySpots(session))) / FULL_WAIT_MINUTES;
export const sawSomething = (session, now = Date.now()) => ({ ...session, seenAt: now });

export const beginsAnywhere = (arc) => arc.begins === 'anywhere';
// The words that bring up a storylet: its arc's hook when it is the first of the arc, else its own title.
export const hookOf = (arc) => (arc.loose ? '' : arc.hook || (arc.beats[0] || {}).promise || '');
export const wordsFor = (story, key) => { const arc = storyOf(story, key), b = beatOf(story, key); return !arc.loose && b.n === 1 ? hookOf(arc) : b.promise; };

export const walkedMeters = (session) => walkOf(session).path.reduce((sum, p, i, path) => sum + (i ? distanceMeters(path[i - 1], p) : 0), 0);
const underWay = (session, arc) => !arc.loose && (session.done || []).some((d) => d.story === arc.id);
// The same walk gives the same picks, so a test can be repeated; two walks do not.
const chance = (session) => { let h = Math.floor((session.startedAt || 0) % 2147483647) + 7919 * ((session.done || []).length + 1) + 104729 * (session.hooks || 0); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// What comes up now: { key, place, why }, or null. find(kinds, meters): the best real place of those kinds that near, or null; kinds null is any.
export function nextSpot(session, story, { find, now = Date.now(), random = () => chance(session) }) {
  if (!emptySpots(session)) return null;
  const order = offerFor(session, story, now, { skip: spotsOf(session).map((s) => s.thing), size: Infinity });
  const of = (key) => ({ key, arc: storyOf(story, key), kinds: beatOf(story, key).livesAt || [] });
  const all = order.map(of);
  const walk = walkedMeters(session) >= ON_THE_WAY_METERS ? arcsOfTheWalk(story, session.opener) : new Set();
  for (const x of all) if (underWay(session, x.arc) || walk.has(x.arc.id)) {
    const place = find(x.kinds, NEXT_METERS) || find(null, NEXT_METERS);
    if (place) return { key: x.key, place, why: underWay(session, x.arc) ? 'the arc is under way' : 'it is why they set out' };
  }
  const hunger = hungerOf(session, now);
  if (hunger < HALF) return null;
  const pick = (list) => (list.length ? list[Math.min(list.length - 1, Math.floor(random() * list.length))] : null);
  const at = (x, meters, any = false) => { const place = find(x.kinds, meters) || (any ? find(null, meters) : null); return place && { key: x.key, place }; };
  for (const x of all) if (x.arc.loose) { const hit = at(x, HUNGRY_METERS, true); if (hit) return { ...hit, why: 'it noticed something' }; }
  const hooks = all.filter((x) => !x.arc.loose && !underWay(session, x.arc));
  if (hunger >= 1) {
    const hit = pick(hooks.map((x) => at(x, HUNGRY_METERS, beginsAnywhere(x.arc))).filter(Boolean));
    return hit && { ...hit, why: 'the player is hungry' };
  }
  const hit = pick(hooks.filter((x) => !beginsAnywhere(x.arc)).map((x) => at(x, CLOSE_METERS)).filter(Boolean));
  return hit && { ...hit, why: 'its place is close' };
}

// says: the hook or title as it was said, with this walk's words in it.
export function addSpot(session, story, { key, place }, now = Date.now()) {
  const { kind, name, lat, lon, label } = place;
  const says = sayNow(session, story, storyOf(story, key).id, wordsFor(story, key), now);
  return sawSomething({ ...noteTold(session, story, 'title', { ...place, thing: key }, says, now), hooks: (session.hooks || 0) + 1, spots: [...spotsOf(session), { thing: key, says, kind, name, lat, lon, ...(label ? { label } : {}), from: Math.round(place.dist || 0) }] }, now);
}
export const dropSpots = (session, keys) => ({ ...session, spots: spotsOf(session).filter((s) => !keys.includes(s.thing)) });

// Spots let go: no longer next in their arc, run past and too far to turn back for, or left behind. Never because time has passed.
export function letGo(session, story, pos, { now = Date.now(), passed = () => false } = {}) {
  const open = available(session, story, now);
  const far = (s) => distanceMeters(pos, s);
  const gone = spotsOf(session).filter((s) => !open.includes(s.thing) || (passed(s.thing) ? far(s) > TURN_BACK_METERS : far(s) > Math.max(LEAVE_METERS, (s.from || 0) + TURN_BACK_METERS)));
  return gone.length ? dropSpots(session, gone.map((s) => s.thing)) : session;
}
