// Why the player set out. A walk begins with one opening (a file in story/10-open-the-story): a few lines that say where they are going and
// what for. "goes_to" says which kinds of destination it fits. An opening opens arcs of its own, which no other walk has, and an ending can
// wait for it. Which one it was is kept in session.opener. Pure.
export const ANY = 'any'; // in "goes_to": every destination, also one whose kind is not known (a street address)
const DESTINATION = /\$destination\b/g;

const goesTo = (o, kind) => (o.goesTo || []).includes(kind);
// The openings a walk to this place could begin with. With no destination, the ones that have words for that.
export const openingsFor = (story, dest = null) => (story.openings || []).filter((o) => (dest ? goesTo(o, ANY) || goesTo(o, dest.kind) : !!o.nowhere));

// One at random. An opening that names the kind of place the destination is counts twice.
function pickFrom(fit, dest, startedAt) {
  const list = [...fit, ...(dest ? fit.filter((o) => goesTo(o, dest.kind)) : [])];
  if (!list.length) return null;
  let h = Math.floor(startedAt % 2147483647) + 104729;
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return list[((h ^ (h >>> 16)) >>> 0) % list.length];
}
export function pickOpening(story, { dest = null, startedAt = 0 } = {}) {
  const fit = openingsFor(story, dest);
  return fit.length ? pickFrom(fit, dest, startedAt) : pickFrom(story.openings || [], null, startedAt);
}

// Each kind of walk remembers the openings in its current cycle, in the order they were told.
export function nextWalkOpening(story, { dest = null, startedAt = 0 } = {}, history = {}) {
  const fit = openingsFor(story, dest);
  if (!fit.length) return { opening: pickOpening(story, { dest, startedAt }), history };
  const key = dest ? `to:${fit.some((o) => goesTo(o, dest.kind)) ? dest.kind : ANY}` : 'loose';
  const stored = history[key];
  const used = Array.isArray(stored) ? stored.filter((id) => fit.some((o) => o.id === id)) : [];
  const unused = fit.filter((o) => !used.includes(o.id));
  const next = unused.length ? unused : fit.filter((o) => o.id !== used.at(-1));
  const opening = pickFrom(next.length ? next : fit, dest, startedAt);
  return { opening, history: { ...history, [key]: [...(unused.length ? used : []), opening.id] } };
}

// What is told: the words for a walk with a destination, or with none. $destination is the name of the place.
export const openingText = (o, dest = null) => (!o ? '' : dest ? o.opening : o.nowhere || o.opening);
export const UNNAMED = 'Selected location'; // what a destination chosen on the map is called where nothing has a name
export const nameTheDestination = (text, dest) => (dest ? String(text || '').replace(DESTINATION, () => (dest.name === UNNAMED ? 'your destination' : dest.name)) : text);
export const withoutDestination = (text) => String(text || '').replace(DESTINATION, '');

// The arcs that are seen first, because the walk is about them: the ones its opening opens, and the ones their storylets open.
export function arcsOfTheWalk(story, opener) {
  const o = (story.openings || []).find((x) => x.id === opener);
  const own = o ? o.opens || [] : [];
  return new Set([...own, ...story.stories.filter((s) => own.includes(s.id)).flatMap((s) => s.beats.flatMap((b) => b.opens || []))]);
}
export const startingArcs = (story, opener) => new Set(((story.openings || []).find((x) => x.id === opener) || {}).opens || []);

// What the player set out to do, for as long as it is not done: { goal, unfinished, arc }, or null. It is done when the arc of the opening is
// finished. unfinished: what is told at the end of a walk that ended before that.
export function goalOfTheWalk(session, story) {
  const o = (story.openings || []).find((x) => x.id === session.opener), arc = o && story.stories.find((s) => (o.opens || []).includes(s.id));
  if (!arc || !o.goal || arc.beats.every((b) => (session.done || []).some((d) => d.key === b.key))) return null;
  return { goal: o.goal, unfinished: o.unfinished || '', arc };
}
