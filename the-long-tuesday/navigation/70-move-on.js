// What moves a walk on without a button: walking, or the telling coming to its end. Plain state, no phone, no page.
import { distanceMeters } from './10-measure-the-ground.js';

export const OPENING_METERS = 15; // walk this far during the opening and the ways come up
export const SCENE_METERS = 25; // walk this far on from a place and the next ways come up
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
