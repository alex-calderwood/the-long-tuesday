// Finds what is missing or cannot be played in the micro-events (10-write-the-story/37-chain-the-fragments). Pure.
// findTheGaps calls this with the helpers it already has, so the same rules for people, places, conditions, icons and dashes apply.
import { POSITIONS } from '../30-tell-the-story/07-name-the-positions.js';

export const MIN_FRAGMENTS = 30;
const blank = (s) => typeof s !== 'string' || s.trim() === '';
const strings = (f) => (f.needs || []).length + (f.after || []).length + (f.takes || []).length;

export function findFragmentGaps(story, { personIds = new Set(), conditionProblem = () => null, iconProblem = () => null, PLACE_KINDS = [], noDash = () => {}, gap = () => {} } = {}) {
  const frags = story.fragments;
  if (!Array.isArray(frags)) return [];
  const found = [];
  const say = (where, what) => { found.push({ where, what }); gap(where, what); };

  if (frags.length < MIN_FRAGMENTS) say('37-chain-the-fragments/', `only ${frags.length} micro-events: at least ${MIN_FRAGMENTS} are needed`);

  const ids = new Map();
  for (const f of frags) {
    if (blank(f.id)) { say(f.file, 'a micro-event has no id'); continue; }
    if (ids.has(f.id)) say(f.file, `micro-event ${f.id}: id used twice`);
    ids.set(f.id, f);
  }
  const known = new Set((story.arcs || []).map((a) => a.id));
  const byArc = new Map();
  for (const f of frags) for (const a of f.arcs || []) { if (!byArc.has(a)) byArc.set(a, []); byArc.get(a).push(f); }

  for (const a of story.arcs || []) {
    if (blank(a.id)) say(a.file, 'an arc has no id');
    if (blank(a.name)) say(a.file, `arc ${a.id}: no name`);
    noDash(a.file, `arc ${a.id}`, [a.name]);
  }

  for (const f of frags) {
    if (blank(f.id)) continue;
    const w = f.file;
    const k = `micro-event ${f.id}`;
    if (!(f.arcs || []).length) say(w, `${k}: no "arcs" (the arcs it can serve)`);
    for (const a of f.arcs || []) if (story.arcs && !known.has(a)) say(w, `${k}: "arcs: ${a}" is not an arc (an arc is a folder with an arc.md)`);
    if (!POSITIONS.includes(f.at)) say(w, `${k}: "at: ${f.at || ''}" must be one of opening, development, turn or closure`);
    if (!(f.fits || []).length) say(w, `${k}: no "fits" (the kinds of place it suits, from: ${PLACE_KINDS.join(', ')})`);
    for (const kind of f.fits || []) if (!PLACE_KINDS.includes(kind)) say(w, `${k}: "fits: ${kind}": ${kind} is not a kind of place (use: ${PLACE_KINDS.join(', ')})`);
    for (const who of f.with || []) if (!personIds.has(who)) say(w, `${k}: "with: ${who}": ${who} is nobody in 20-meet-the-people`);
    if (blank(f.text)) say(w, `${k}: no "text"`);
    const ip = iconProblem(f.icon);
    if (ip === 'none') say(w, `${k}: no icon, draw it as ${String(w).replace(/\.md$/, '.svg')}`);
    else if (ip) say(w, `${k}: icon ${ip}`);
    for (const n of f.needs || []) { const pr = conditionProblem(n); if (pr) say(w, `${k}: needs ${pr}`); }
    for (const x of f.after || []) {
      const target = ids.get(x);
      if (!target) say(w, `${k}: "after: ${x}" is not a micro-event`);
      else {
        if (!(target.arcs || []).some((a) => (f.arcs || []).includes(a))) say(w, `${k}: "after: ${x}" is in another arc, so it must be of the same arc`);
        else if (POSITIONS.indexOf(target.at) >= POSITIONS.indexOf(f.at)) say(w, `${k}: "after: ${x}" is not earlier in the arc than ${f.at}`);
      }
    }
    for (const t of f.takes || []) {
      const given = frags.some((g) => g !== f && (g.gives || []).includes(t) && (g.arcs || []).some((a) => (f.arcs || []).includes(a)) && POSITIONS.indexOf(g.at) < POSITIONS.indexOf(f.at));
      if (!given) say(w, `${k}: takes "${t}", but no earlier micro-event of its arc gives it`);
    }
    noDash(w, k, [f.text]);
  }

  // Every arc can be told start to finish, and cannot stall: each position has one fragment with no strings, and it can be closed from anywhere.
  for (const [arc, list] of byArc) {
    for (const pos of POSITIONS) {
      const here = list.filter((f) => f.at === pos);
      if (!here.length) say('37-chain-the-fragments/', `arc ${arc}: no fragment at ${pos}`);
      else if (!here.some((f) => !strings(f))) say('37-chain-the-fragments/', `arc ${arc}: every fragment at ${pos} waits on something; one at ${pos} must have no strings (no needs, after or takes), so the arc cannot stall`);
    }
    if (!list.some((f) => f.at === 'closure' && f.settles && !strings(f))) say('37-chain-the-fragments/', `arc ${arc}: no closure says "settles: yes" with no strings, so a session that ends with it open cannot close it`);
  }
  return found;
}
