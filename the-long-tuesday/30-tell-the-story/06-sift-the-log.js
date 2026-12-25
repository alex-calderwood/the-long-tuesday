// Story sifting: small patterns read off what the player actually did (the session's event log and goals).
// A storylet can wait for one with "needs: [noticed <name>]", so the game pays off a shape the walk made by itself.
// Pure: each pattern looks at { log, goals } and says yes or no. Nothing here writes words; storylets do.
const places = (s) => (s.log || []).map((e) => e.place);
const goalLog = (s) => (s.goals && Array.isArray(s.goals.log) ? s.goals.log : []);
const lastN = (xs, n) => (xs.length >= n ? xs.slice(-n) : null);

export const PATTERNS = [
  { name: 'water-twice', says: 'the last two places were both by water (the start of always-water)', test: (s) => { const l = lastN(places(s), 2); return !!l && l.every((p) => p === 'water'); } },
  { name: 'always-water', says: 'the last three places were all by water', test: (s) => { const l = lastN(places(s), 3); return !!l && l.every((p) => p === 'water'); } },
  { name: 'dropped-three', says: 'the last three goals were all dropped', test: (s) => { const l = lastN(goalLog(s), 3); return !!l && l.every((g) => g.status === 'dropped'); } },
  { name: 'late-twice', says: 'two goals were reached late', test: (s) => goalLog(s).filter((g) => g.why === 'late').length >= 2 },
  { name: 'cat-after-slip', says: 'a beat ended in a slip, and the cat was in the very next one', test: (s) => { const l = lastN(s.log || [], 2); return !!l && l[0].level === 'slip' && (l[1].with || []).includes('cat'); } },
  { name: '<person>-twice', says: 'the same person (not the cat) was met at two different kinds of place, e.g. ines-twice', test: () => false },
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
