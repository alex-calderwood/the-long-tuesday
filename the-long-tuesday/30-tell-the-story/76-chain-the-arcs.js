// The arcs: each arrival closes some distance. A micro-event is a short fragment that belongs to one or more arcs, at one of four positions
// (opening, development, turn, closure). An arc is told by one fragment per position, in order. Every arrival (in 30-play-the-session)
// moves exactly one arc exactly one step: it opens one, or it takes one open arc to its next position. Nothing is generated;
// the words are the fragments in 10-write-the-story/37-chain-the-fragments. Reuses: the condition grammar (05-read-a-condition, through
// holds() in 30-play-the-session), the sifted patterns (06-sift-the-log, a fragment can need "noticed always-water"), and the place log
// the goals (80-keep-the-goals) read. The format is described in 10-write-the-story/MICRO-EVENTS.md.
import { holds } from './30-play-the-session.js';

import { POSITIONS, OPEN_TARGET } from './07-name-the-positions.js';
export { POSITIONS, OPEN_TARGET };

const fragments = (story) => story.fragments || [];
const arcList = (state) => (Array.isArray(state.arcs) ? state.arcs : []);

// Every arc that has fragments: arc id -> { opening: [...], development: [...], turn: [...], closure: [...] }, in file order.
export function arcsOf(story) {
  const out = new Map();
  for (const f of fragments(story)) {
    for (const arc of f.arcs || []) {
      if (!out.has(arc)) out.set(arc, Object.fromEntries(POSITIONS.map((p) => [p, []])));
      const by = out.get(arc);
      if (by[f.at]) by[f.at].push(f);
    }
  }
  return out;
}

const usedIn = (state) => new Set(arcList(state).flatMap((a) => a.used || []));
const strings = (f) => (f.needs || []).length + (f.after || []).length + (f.takes || []).length;
export const hasStrings = strings;

// A fragment can play for an arc when everything it holds on to is there: what it waits "after" has played,
// what it "takes" is carried by this arc, and what it "needs" holds.
function playable(f, arc, state, story, used, now) {
  if (used.has(f.id)) return false;
  if (!(f.after || []).every((k) => used.has(k))) return false;
  const held = arc ? arc.held || [] : [];
  if (!(f.takes || []).every((t) => held.includes(t))) return false;
  return (f.needs || []).every((c) => holds(c, state, story, now));
}

// Everything that could play now: the fragment at the next position of each open arc, and an opening for each arc not yet begun.
// Each comes back as the fragment plus the arc it would serve.
export function candidates(state, story, { now = Date.now() } = {}) {
  const by = arcsOf(story);
  const used = usedIn(state);
  const out = [];
  for (const [id, pos] of by) {
    const arc = arcList(state).find((a) => a.id === id);
    if (arc && arc.closed) continue;
    const step = arc ? arc.step : 0;
    const here = pos[POSITIONS[step]] || [];
    for (const f of here) if (playable(f, arc || null, state, story, used, now)) out.push({ ...f, arc: id, step: step + 1 });
  }
  return out;
}

// A small deterministic turn, so one session always plays the same and two sessions differ.
const turn = (state, n) => (n ? (Math.abs(Math.floor(state.startedAt || 0)) + 7 * usedIn(state).size + 13 * (state.round || 0)) % n : 0);

// One arrival: open an arc (while fewer than OPEN_TARGET are open and one fits the place), else take the open arc nearest closure one step on.
// Within a step, a fragment that fits the kind of place wins; none that fits still plays, so the arc never waits on a place.
export function advance(state, story, { place, now = Date.now() } = {}) {
  const all = candidates(state, story, { now });
  if (!all.length) return { state, fragment: null };
  const arcs = arcList(state);
  const open = arcs.filter((a) => !a.closed);
  const fit = (f) => (f.fits || []).includes(place);
  const choose = (xs) => { const fits = xs.filter(fit); const pool = fits.length ? fits : xs; return pool[turn(state, pool.length)]; };
  const openers = all.filter((f) => !arcs.some((a) => a.id === f.arc));
  const onward = all.filter((f) => open.some((a) => a.id === f.arc));
  let pick = null;
  if (open.length < OPEN_TARGET && openers.some(fit)) pick = choose(openers.filter(fit));
  if (!pick && onward.length) {
    const order = [...open].sort((a, b) => b.step - a.step || arcs.indexOf(a) - arcs.indexOf(b));
    for (const a of order) { const mine = onward.filter((f) => f.arc === a.id); if (mine.length) { pick = choose(mine); break; } }
  }
  if (!pick && openers.length && (open.length < OPEN_TARGET || !onward.length)) pick = choose(openers);
  if (!pick) return { state, fragment: null };

  const closing = pick.at === 'closure';
  const prior = arcs.find((a) => a.id === pick.arc);
  const arc = prior
    ? { ...prior, step: prior.step + 1, held: [...new Set([...(prior.held || []), ...(pick.gives || [])])], used: [...prior.used, pick.id], closed: closing }
    : { id: pick.arc, step: 1, held: [...(pick.gives || [])], used: [pick.id], closed: closing, round: state.round || 0 };
  const flags = [...(state.flags || [])];
  for (const f of pick.sets || []) if (!flags.includes(f)) flags.push(f);
  const fragment = { id: pick.id, arc: pick.arc, at: pick.at, step: arc.step, closes: closing, text: pick.text || '', icon: pick.icon || '', with: [...(pick.with || [])], fits: [...(pick.fits || [])], file: pick.file };
  return { state: { ...state, arcs: prior ? arcs.map((a) => (a === prior ? arc : a)) : [...arcs, arc], flags }, fragment };
}

// The session is over: every arc still open is closed by the fragment written to settle it from anywhere ("settles: yes", no strings).
// Returns the new state and what was told.
export function settle(state, story) {
  const by = arcsOf(story);
  const settled = [];
  const arcs = arcList(state).map((a) => {
    if (a.closed) return a;
    const closers = (by.get(a.id) || {}).closure || [];
    const f = closers.find((c) => c.settles && !strings(c)) || closers.find((c) => !strings(c)) || closers[0];
    if (f) settled.push({ id: f.id, arc: a.id, step: a.step + 1, text: f.text || '', icon: f.icon || '', with: [...(f.with || [])] });
    return { ...a, closed: true, used: f ? [...a.used, f.id] : a.used };
  });
  return { state: { ...state, arcs }, settled };
}
