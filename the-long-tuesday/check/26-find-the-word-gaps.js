// Part of the check: the shared word sets, and every $word in the writing. findTheGaps calls this. Pure.
import { usesIn, FORMS, FOLLOWS } from '../engine/44-choose-the-words.js';
import { withoutDestination } from '../engine/76-pick-the-opening.js';

const FILE = '05-share-the-words/words.md';
// Where a $word can stand. Anywhere else the player would hear the dollar sign.
const told = (story) => [
  ...(story.openings || []).map((o) => [o.file, `opening ${o.id}`, [withoutDestination(o.opening), o.nowhere]]), // $destination is the place they go to
  ...story.stories.flatMap((s) => [[s.file, `arc ${s.id}`, [s.hook]], ...(s.beats || []).map((b) => [b.file, `storylet ${b.key}`, [b.promise, b.glimpse, b.scene, b.more, b.recap, ...(b.callbacks || []).map((c) => c.text)]])]),
  ...(story.endings || []).map((e) => [e.file, `ending ${e.id}`, [e.text]]),
];
const plain = (story) => [
  ...(story.people || []).map((p) => [p.file, `person ${p.id}`, [p.name, p.seenAs]]),
  ...(story.things || []).map((t) => [t.file, `thing ${t.id}`, [t.name, t.text]]),
  ...(story.goals || []).map((g) => [g.file, `goal ${g.id}`, [g.line, g.promise, g.payoff, g.reached, g.missed, g.late]]),
  ...(story.exercises || []).map((m) => [m.file, `move ${m.id}`, [m.doText, m.swap, ...(m.lines || [])]]),
];

export function findWordGaps(story, { gap, noDash }) {
  const sets = story.words || [], names = new Set();
  for (const w of sets) {
    const k = `word set "${w.name}"`;
    if (!/^[a-z][a-z0-9_]*$/.test(w.name)) gap(FILE, `${k}: a name is small letters, digits and _, starting with a letter`);
    if (names.has(w.name)) gap(FILE, `${k}: used twice`);
    names.add(w.name);
    if (w.words.length < 2) gap(FILE, `${k}: needs two words or more, with a | between them`);
    for (const x of w.words) if (/[$[\]().]/.test(x)) gap(FILE, `${k}: "${x}" can only be letters, spaces, hyphens and apostrophes`);
    if (w.follows && !FOLLOWS[w.follows]) gap(FILE, `${k}: "follows ${w.follows}" is not one of: ${Object.keys(FOLLOWS).join(', ')}`);
    else if (w.follows && w.words.length !== FOLLOWS[w.follows].of) gap(FILE, `${k}: follows ${w.follows}, so it needs exactly ${FOLLOWS[w.follows].of} words`);
    noDash(FILE, k, w.words);
  }
  for (const [file, k, texts] of told(story)) for (const { name, forms } of texts.flatMap(usesIn)) {
    if (!names.has(name)) gap(file, `${k}: "$${name}" is not a word set in ${FILE}`);
    for (const f of forms) if (!FORMS.includes(f)) gap(file, `${k}: "$${name}.${f}()" is not a form (use ${FORMS.map((x) => `.${x}()`).join(', ')})`);
  }
  for (const [file, k, texts] of plain(story)) for (const { name } of texts.flatMap(usesIn)) gap(file, `${k}: "$${name}" cannot stand here, only in the opening, a storylet, a hook or an ending`);
}
