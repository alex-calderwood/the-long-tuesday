// The places that wait: real places near the player where a storylet is, so that there are always a few things to walk to. With the next
// place of the route and a Sighting turned toward there are AIM options, never more than MOST. Walking to one plays it. Pure.
// State: session.waiting [{ key, kind, name, lat, lon, label?, no }], session.routeNo, session.sighting.no. A number is the lowest free one
// when the option comes up, and is kept while the option is there.
import { available, offerFor, beatOf, storyOf } from './30-play-the-session.js';
import { startingArcs } from './76-pick-the-opening.js';
import { placeFor, beginsAnywhere, underWay, reachSighting } from './78-pick-a-sighting.js';
import { knownNear } from './32-keep-the-places.js';
import { candidates, spotsAlongRoads } from '../navigation/30-pick-the-targets.js';
import { distanceMeters, bearingDegrees, angleBetween } from '../navigation/10-measure-the-ground.js';
import { CLEAR_OF_DEST } from '../trip/40-keep-the-destination.js';

export const AIM = 4, MOST = 5;
export const NEAR = 80, REACH = 400, GONE = 600; // meters: picked from this near to this far, and let go when farther than GONE
const APART = 60, SPREAD = 60; // meters between two places, and degrees between their directions when there is the choice

const arcKey = (story, key) => { const arc = storyOf(story, key); return arc.loose ? key : arc.id; };

// pos: where the player is. data: the map's places and streets, or null. roads: the map is live, so spots along roads count. places: the places of
// the route still ahead. next: the route has a place on the screen. Returns the same session when nothing changes.
export function keepWaiting(session, story, { pos, data = null, roads = false, places = [], next = false, now = Date.now() }) {
  const playable = new Set(available(session, story, now));
  const seen = session.sighting || null, turned = !!(seen && seen.chosen), others = (next ? 1 : 0) + (turned ? 1 : 0);
  const far = (w) => distanceMeters(pos, w);
  let waiting = (session.waiting || []).filter((w) => playable.has(w.key) && far(w) <= GONE && !(seen && arcKey(story, w.key) === arcKey(story, seen.thing)));
  while (waiting.length && others + waiting.length > MOST) { const out = waiting.reduce((a, b) => (far(b) > far(a) ? b : a)); waiting = waiting.filter((w) => w !== out); }
  if (data && others + waiting.length < AIM) waiting = fill(session, story, waiting, AIM - others, { pos, data, roads, places, now });
  // Numbers already held are kept; then those without one take the lowest free: the route, the Sighting, the rest.
  const used = new Set(), claim = (no) => (no >= 1 && no <= MOST && !used.has(no) ? (used.add(no), no) : 0);
  const free = () => { let n = 1; while (used.has(n)) n++; used.add(n); return n; };
  let routeNo = next ? claim(session.routeNo) : 0, seenNo = turned ? claim(seen.no) : 0;
  const held = waiting.map((w) => claim(w.no));
  if (next && !routeNo) routeNo = free();
  if (turned && !seenNo) seenNo = free();
  waiting = waiting.map((w, i) => (held[i] ? w : { ...w, no: free() }));
  const out = { ...session, waiting, ...(next ? { routeNo } : {}), ...(turned ? { sighting: seen.no === seenNo ? seen : { ...seen, no: seenNo } } : {}) };
  const same = session.waiting && waiting.length === session.waiting.length && waiting.every((w, i) => w === session.waiting[i]) && out.routeNo === session.routeNo && out.sighting === session.sighting;
  return same ? session : out;
}

// More places until there are `want`: a storylet for each, one to an arc, in the order the engine offers them. First those that have a place in a
// direction of their own, then any.
function fill(session, story, waiting, want, { pos, data, roads, places, now }) {
  const seen = session.sighting || null, start = startingArcs(story, session.opener);
  const taken = [...knownNear(session, pos), ...(seen ? [seen] : []), ...waiting];
  const out = [...waiting], arcs = new Set([...waiting, ...(seen ? [{ key: seen.thing }] : [])].map((w) => arcKey(story, w.key)));
  const pool = [...candidates(pos, data, { min: NEAR, max: REACH }), ...(roads ? spotsAlongRoads(pos, data, { min: NEAR, max: REACH }) : [])]
    .filter((c) => c.name && places.every((p) => distanceMeters(c, p) > CLEAR_OF_DEST));
  const clear = (c) => !taken.some((t) => (t.name && t.name === c.name && !c.along) || distanceMeters(t, c) < APART) && !out.some((t) => distanceMeters(t, c) < APART);
  const apart = (c) => [...out, ...(seen && seen.chosen ? [seen] : [])].every((w) => angleBetween(bearingDegrees(pos, w), bearingDegrees(pos, c)) >= SPREAD);
  const offer = offerFor(session, story, now, { size: Infinity });
  for (const spread of [true, false]) {
    for (const key of offer) {
      if (out.length >= want) return out;
      const arc = storyOf(story, key), id = arcKey(story, key);
      if (arcs.has(id) || start.has(arc.id)) continue;
      const x = { key, arc, kinds: beatOf(story, key).livesAt || [] };
      const find = (kinds) => pool.find((c) => (!kinds || kinds.includes(c.kind)) && clear(c) && (!spread || apart(c))) || null;
      const place = placeFor(session, x, beginsAnywhere(arc) || underWay(session, arc), find);
      if (!place) continue;
      const { kind, name, lat, lon, label } = place;
      out.push({ key, kind, name, lat, lon, ...(label ? { label } : {}) });
      arcs.add(id);
    }
  }
  return out;
}

// The player is there. A Sighting turned toward is let be, unless this is it.
export function reachPlace(session, story, option) {
  const s = session.sighting && session.sighting.thing === option.thing ? reachSighting(session, story) : session;
  return { ...s, waiting: (s.waiting || []).filter((w) => w.key !== option.thing) };
}

// What a save held, as far as it still makes sense. known: the storylets there are; done: those already played.
export const loadWaiting = (saved, known, done) => (Array.isArray(saved) ? saved : []).filter((w) => w && known.has(w.key) && !done.some((d) => d.key === w.key)
  && Number.isFinite(w.lat) && Number.isFinite(w.lon) && Number.isInteger(w.no) && w.no >= 1 && w.no <= MOST);
