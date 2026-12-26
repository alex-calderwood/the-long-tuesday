// What moves a walk on without a button: walking, or the telling coming to its end. Plain state, no phone, no page.
import { distanceMeters } from './10-measure-the-ground.js';
import { MOVING } from './40-judge-the-leg.js';

export const OPENING_METERS = 15; // walk this far during the opening and the ways come up
export const SCENE_METERS = 25; // walk this far on from a place and the next ways come up
export const AWAY_METERS = 60; // walk this far away from every way and new ones are picked
export const SCENE_WAIT_SECONDS = 20; // standing still: this long after the telling ends
export const WORDS_PER_SECOND = 2.5;
export const MAX_ACCURACY = 50; // a reading less sure than this is not used

const trusted = (fix) => !(fix.accuracy > MAX_ACCURACY);

export const readingSeconds = (text) => Math.max(4, String(text || '').split(/\s+/).filter(Boolean).length / WORDS_PER_SECOND);

// ---- the telling ----
export const newTelling = (text, now) => ({ at: now, read: readingSeconds(text), heard: false, overAt: null });
// Over when the voice that was heard has stopped; with no voice, after the reading time. A voice that the browser
// says is still going long past any reading is given up on (some phones never say they have finished).
export function hear(t, { voice, speaking, now }) {
  if (t.overAt != null) return t;
  const elapsed = (now - t.at) / 1000;
  if (voice && speaking && elapsed < t.read * 3 + 30) return t.heard ? t : { ...t, heard: true };
  return (voice && t.heard) || elapsed >= t.read ? { ...t, overAt: now } : t;
}

// ---- walking on ----
// place: where the scene is, if known; at: where you stood when it came up. Without a place, the first reading is used.
export const newMove = ({ place = null, at = null } = {}) => ({ from: place || at, place: !!place, closest: place && at ? distanceMeters(place, at) : null, over: 0 });
// Two readings in a row past the line, so one stray reading does nothing. From a place, the line is measured from
// the closest you came to it, so walking up to it does not count.
export function watchMove(m, fix, meters) {
  if (!trusted(fix)) return { move: m, moved: false };
  if (!m.from) return { move: { ...m, from: { lat: fix.lat, lon: fix.lon } }, moved: false };
  const d = distanceMeters(m.from, fix);
  const closest = m.place ? Math.min(m.closest ?? d, d) : 0;
  const over = d - closest >= Math.max(meters, fix.accuracy || 0) ? m.over + 1 : 0;
  return { move: { ...m, closest, over }, moved: over >= 2 };
}

// ---- walking away from all the ways ----
const STEP = 8; // smaller moves are the phone wandering
const NEARER = 10; // this much closer to any way and the count starts again
// away: null to start. Returns { away, turnedAway }. Standing still, or jitter around one spot, never turns away:
// the count needs real steps and ground between where it began and where you are.
export function watchAway(away, fix, ways) {
  if (!trusted(fix) || !ways.length || (typeof fix.speed === 'number' && fix.speed < MOVING)) return { away, turnedAway: false };
  const at = { lat: fix.lat, lon: fix.lon };
  const dists = ways.map((w) => distanceMeters(at, w));
  const fresh = { from: at, last: at, walked: 0, dists };
  if (!away || away.dists.length !== dists.length) return { away: fresh, turnedAway: false };
  const step = distanceMeters(away.last, at);
  if (step < Math.max(STEP, (fix.accuracy || 0) / 2)) return { away, turnedAway: false };
  if (dists.some((d, i) => d < away.dists[i] - NEARER)) return { away: fresh, turnedAway: false };
  const walked = away.walked + step;
  const turnedAway = walked >= AWAY_METERS && distanceMeters(away.from, at) >= AWAY_METERS * 0.75 && dists.every((d, i) => d > away.dists[i] + NEARER);
  return { away: turnedAway ? null : { ...away, last: at, walked }, turnedAway };
}
