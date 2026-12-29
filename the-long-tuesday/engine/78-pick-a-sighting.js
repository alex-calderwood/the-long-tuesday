// When something new is seen, and what. A Sighting is a storylet at a real place close by, seen just in front of a corner where one turn leads to it and the street also goes on. It
// takes over the whole screen. The player answers by walking: turning toward it, or keeping on. Only the distance walked brings one up, never
// the time. The game picks a short distance; once the player has walked it, the next storylet that has a place close by is seen. What goes first:
//   why they set out    the arc the opening opened, start to end, and what that arc opened in turn;
//   an arc under way    its next storylet, after a while at any place unless it needs grass or water, but not the same arc twice running while there is something else to see;
//   something noticed   a storylet that waited for a shape in the walk;
//   a new arc           at its own kind of place, or anywhere if its story.md says "begins: anywhere".
// Turned toward, it stays until the player gets there or leaves it far behind. Passed, it is gone for this walk, and so is its arc. An arc the
// player has already been to is seen once more before it goes. The arc they set out for is never gone: it is seen again later, so that it can end. Pure.
// State: session.sighting, session.sinceMark (meters walked at the last new thing), session.sightAfter, session.missed, session.gone.
import { offerFor, beatOf, storyOf } from './30-play-the-session.js';
import { arcsOfTheWalk, startingArcs } from './76-pick-the-opening.js';
import { glimpseAt, noteAt, noteTold } from './32-keep-the-places.js';
import { walkOf } from './08-log-the-walk.js';
import { sayNow } from './44-choose-the-words.js';

export const FIRST_METERS = 60; // the first sighting of a walk
export const SHORTEST_METERS = 20, LONGEST_METERS = 40; // between one thing and the next: somewhere from the one to the other
export const ANY_PLACE_METERS = 100; // an arc under way waits this long for its own kind of place, and then takes any
export const HEAR_METERS = 100; // it waits for a scene that is still being read aloud, but no longer than this
export const LEFT_METERS = 150; // turned toward, and then left behind by this much: the player has gone another way
export const BEGINS = ['at its place', 'anywhere'];

export const beginsAnywhere = (arc) => arc.begins === 'anywhere';
// The words on the card once the player has turned toward it: the hook of an arc when it is the first of the arc, else the storylet's own title.
export const hookOf = (arc) => (arc.loose ? '' : arc.hook || (arc.beats[0] || {}).promise || '');
export const wordsFor = (story, key) => { const arc = storyOf(story, key), b = beatOf(story, key); return !arc.loose && b.n === 1 ? hookOf(arc) : b.promise; };

export const sightingOf = (session) => (session && session.sighting) || null;
export const undecided = (session) => !!sightingOf(session) && !session.sighting.chosen;
export const walkedMeters = (session) => walkOf(session).meters;
export const sinceLast = (session) => Math.max(0, walkedMeters(session) - (session.sinceMark || 0));
export const sightAfter = (session) => session.sightAfter ?? FIRST_METERS;
export const isDue = (session, { speaking = false } = {}) => sinceLast(session) >= sightAfter(session) + (speaking ? HEAR_METERS : 0);

// Grass and water cannot be put on a street corner: a storylet that only happens there waits for them, however long.
const canMove = (kinds) => kinds.some((k) => k !== 'green' && k !== 'water');
export const underWay = (session, arc) => !arc.loose && (session.done || []).some((d) => d.story === arc.id);
// The same walk gives the same picks, so a test can be repeated; two walks do not. salt: one draw does not decide the next.
const chance = (session, salt = 0) => { let h = Math.floor((session.startedAt || 0) % 2147483647) + 7919 * ((session.done || []).length + 1) + 104729 * (session.seen || 0) + 15485863 * salt; h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Something new was just told: the distance to the next sighting is picked, and counts from here.
export function sawSomething(session) {
  if (!(session.round > 1) && !session.seen) return session; // the opening: the first distance stands
  return { ...session, sinceMark: walkedMeters(session), sightAfter: Math.round(SHORTEST_METERS + chance(session, 1) * (LONGEST_METERS - SHORTEST_METERS)) };
}

// Where a storylet may happen: at its own kind of place, or, when `anywhere` allows, at any, never moving grass or water to a corner.
export const placeFor = (session, { arc, kinds }, anywhere, find) => find(kinds) || (anywhere && (canMove(kinds) || (beginsAnywhere(arc) && !underWay(session, arc))) ? find(null) : null);

// What is seen now: { key, place, why }, or null. find(kinds): the best real place of those kinds to turn toward, or null; kinds null is any.
export function nextSighting(session, story, { find, now = Date.now(), random = () => chance(session) }) {
  if (sightingOf(session) || !isDue(session)) return null;
  // A storylet waiting at a place, and its arc, are reached on foot and are not seen as well.
  const held = (session.waiting || []).map((w) => w.key), heldArcs = new Set(held.map((k) => storyOf(story, k)).filter((a) => !a.loose).map((a) => a.id));
  const any = offerFor(session, story, now, { size: Infinity }).filter((key) => !held.includes(key)).map((key) => ({ key, arc: storyOf(story, key), kinds: beatOf(story, key).livesAt || [] }))
    .filter((x) => !heldArcs.has(x.arc.id));
  const walk = arcsOfTheWalk(story, session.opener), start = startingArcs(story, session.opener), last = session.lastArc;
  const at = (x, anywhere, why) => { const place = placeFor(session, x, anywhere, find); return place && { key: x.key, place, why }; };
  const first = (list, anywhere, why) => { for (const x of list) { const hit = at(x, anywhere(x), why); if (hit) return hit; } return null; };
  const mine = any.filter((x) => underWay(session, x.arc)), own = any.filter((x) => walk.has(x.arc.id) && !underWay(session, x.arc));
  const waited = (x) => walkedMeters(session) - ((session.arcAt || {})[x.arc.id] || 0) >= ANY_PLACE_METERS;
  const pick = (list) => (list.length ? list[Math.min(list.length - 1, Math.floor(random() * list.length))] : null);
  const why = any.filter((x) => start.has(x.arc.id)), soon = (x) => !underWay(session, x.arc) || waited(x);
  return first(why.filter((x) => x.arc.id !== last), soon, 'it is why they set out')
    || first(own.filter((x) => !start.has(x.arc.id)), () => true, 'it is why they set out')
    || first(mine.filter((x) => x.arc.id !== last), waited, 'the arc is under way')
    || first(any.filter((x) => x.arc.loose), () => true, 'it noticed something')
    || pick(any.filter((x) => !x.arc.loose && !underWay(session, x.arc) && !walk.has(x.arc.id)).map((x) => at(x, beginsAnywhere(x.arc), beginsAnywhere(x.arc) ? 'it can begin anywhere' : 'its place is close')).filter(Boolean))
    || first(why, soon, 'it is why they set out')
    || first(mine, waited, 'the arc is under way');
}

// It is on the screen. text: what can be seen from here, with this walk's words in it. side: 'left' or 'right'. course: the way the
// player was going then, in degrees, and angle how far off it the place was. turn: the corner just ahead, and the street there that leads to it.
export function showSighting(session, story, { key, place }, now = Date.now()) {
  const { kind, name, lat, lon, label, side, angle, course, turn = null } = place, arc = storyOf(story, key), option = { thing: key, kind, name, lat, lon, ...(label ? { label } : {}) };
  const text = sayNow(session, story, arc.id, beatOf(story, key).glimpse, now), says = sayNow(session, story, arc.id, wordsFor(story, key), now);
  return { ...glimpseAt(session, story, option, now).session, seen: (session.seen || 0) + 1, lastArc: arc.id, sighting: { ...option, side, turn, course: Math.round(course || 0), angle: Math.round(angle || 0), from: Math.round(place.dist || 0), text, says, chosen: false } };
}
// The player turned toward it.
export function chooseSighting(session, story, now = Date.now()) {
  const s = sightingOf(session);
  return { ...noteTold(session, story, 'title', s, s.says, now), sighting: { ...s, chosen: true } };
}
const atArc = (session, arc) => ({ ...(session.arcAt || {}), [arc.id]: walkedMeters(session) });
export const clearSighting = (session) => ({ ...session, sighting: null });
export function reachSighting(session, story) { const s = sightingOf(session); return s ? { ...clearSighting(session), arcAt: atArc(session, storyOf(story, s.thing)) } : session; }
// The player kept going. The arc they set out for comes up again later. A new arc is over before it began; one they have been to gets one more chance, once per walk.
export function passSighting(session, story, now = Date.now()) {
  const s = sightingOf(session);
  if (!s) return session;
  const arc = storyOf(story, s.thing), missed = session.missed || [], again = underWay(session, arc) && !missed.includes(arc.id);
  const gone = again || startingArcs(story, session.opener).has(arc.id) ? session.gone || [] : [...(session.gone || []), arc.loose ? s.thing : arc.id];
  const after = noteAt(clearSighting(session), 'passed', s, now);
  return sawSomething({ ...after, gone, missed: again ? [...missed, arc.id] : missed, arcAt: atArc(session, arc) });
}
