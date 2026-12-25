// Story sifting: small patterns read off what the player actually did (the session's event log and goals).
// A storylet can wait for one with "needs: [noticed <name>]", so the game pays off a shape the walk made by itself.
// Failing at anything is one more thing to notice here, never an end.
// Pure: each pattern looks at { log, goals, walk } and says yes or no. trigger: the player makes it with their body (where they go, turning,
// standing); the others are about what has already happened. unused: no storylet waits on it yet, and the check does not ask for one. Nothing here writes words; storylets do.
const places = (s) => (s.log || []).map((e) => e.place);
const goalLog = (s) => (s.goals && Array.isArray(s.goals.log) ? s.goals.log : []);
const events = (s, ...kinds) => walkOf(s).events.filter((e) => !kinds.length || kinds.includes(e.kind));
const lastN = (xs, n) => (xs.length >= n ? xs.slice(-n) : null);

import { walkOf } from './08-log-the-walk.js';

export const PATTERNS = [
  { name: 'water-twice', trigger: true, says: 'the last two places were both by water (the start of always-water)', test: (s) => { const l = lastN(places(s), 2); return !!l && l.every((p) => p === 'water'); } },
  { name: 'always-water', trigger: true, says: 'the last three places were all by water', test: (s) => { const l = lastN(places(s), 3); return !!l && l.every((p) => p === 'water'); } },
  { name: 'dropped-three', says: 'the last three goals were all dropped', test: (s) => { const l = lastN(goalLog(s), 3); return !!l && l.every((g) => g.status === 'dropped'); } },
  { name: 'late-twice', says: 'two goals were reached late', test: (s) => goalLog(s).filter((g) => g.why === 'late').length >= 2 },
  { name: 'cat-after-slip', says: 'the player came to one storylet a bit slower than their pace, and the cat was in the very next one', test: (s) => { const l = lastN(s.log || [], 2); return !!l && l[0].level === 'slip' && (l[1].with || []).includes('cat'); } },
  { name: '<person>-twice', says: 'the same person (not the cat) was met at two different kinds of place, e.g. ines-twice', test: () => false },
  { name: 'ran-past-three', trigger: true, unused: true, says: 'the last three places you came near were all run past without stopping', test: (s) => { const l = lastN(events(s, 'arrived', 'passed'), 3); return !!l && l.every((e) => e.kind === 'passed'); } },
  { name: 'turned-back', trigger: true, unused: true, says: 'you ran past something and turned back for it', test: (s) => events(s, 'turned back').length > 0 },
  { name: 'same-place-again', trigger: true, unused: true, says: 'you came back to a place where a scene had already been told', test: (s) => events(s, 'returned').length > 0 },
  { name: 'one-kind', trigger: true, unused: true, says: 'every place you stopped at, three or more, was the same kind of place', test: (s) => { const a = events(s, 'arrived'); return a.length >= 3 && a.every((e) => e.place === a[0].place); } },
  { name: 'stood-still', trigger: true, unused: true, says: 'you stood still for two minutes', test: (s) => events(s, 'stood').length > 0 },
  { name: 'walked-a-loop', trigger: true, unused: true, says: 'you came back to where you had been after walking 400 m or more', test: (s) => events(s, 'looped').length > 0 },
  { name: 'slow-then-fast', trigger: true, unused: true, says: 'you went slowly for about 200 m and then half again as fast for the next 200', test: (s) => events(s, 'sped up').length > 0 },
  { name: 'slow-twice', trigger: true, unused: true, says: 'two scenes were reached well under the pace', test: (s) => (s.log || []).filter((e) => e.level === 'fail').length >= 2 },
];

// Every pattern that holds now, by name; "<person>-twice" for each person met at two kinds of place.
export function sift(state) {
  const out = PATTERNS.filter((p) => p.test(state)).map((p) => p.name);
  const kinds = {};
  for (const e of state.log || []) for (const w of e.with || []) if (w !== 'cat') (kinds[w] = kinds[w] || new Set()).add(e.place);
  for (const [w, k] of Object.entries(kinds)) if (k.size >= 2) out.push(`${w}-twice`);
  return out;
}

// Whether a name could ever be noticed: one of the patterns, or <person>-twice for someone who exists.
export const patternExists = (name, personIds) => PATTERNS.some((p) => p.name === name && !p.name.includes('<')) || (/^([a-z0-9-]+)-twice$/.test(name) && personIds.has(name.replace(/-twice$/, '')) && name !== 'cat-twice');
