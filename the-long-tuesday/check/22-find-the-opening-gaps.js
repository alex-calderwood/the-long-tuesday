// Part of the check: the openings, one of which begins every walk. findTheGaps calls this. Pure.
import { ANY, openingsFor } from '../engine/76-pick-the-opening.js';
import { inspirationProblems } from './24-find-the-scene-gaps.js';

const blank = (s) => typeof s !== 'string' || s.trim() === '';
const FOLDER = '10-open-the-story/';

export function findOpeningGaps(story, { gap, noDash, kinds }) {
  const openings = story.openings || [], ids = new Set();
  for (const o of openings) {
    const w = o.file || FOLDER, k = `opening ${o.id}`;
    if (blank(o.id)) { gap(w, 'an opening has no id'); continue; }
    if (ids.has(o.id)) gap(w, `${k}: id used twice`);
    ids.add(o.id);
    if (blank(o.name)) gap(w, `${k}: no name`);
    if (blank(o.opening)) gap(w, `${k}: no "## opening" (the words for a walk with a destination)`);
    if (/\$destination\b/.test(o.nowhere || '')) gap(w, `${k}: "## with no destination" cannot say $destination`);
    if (!(o.goesTo || []).length) gap(w, `${k}: no "goes_to" (the kinds of destination it fits, or ${ANY})`);
    for (const kind of o.goesTo || []) if (kind !== ANY && !kinds.includes(kind)) gap(w, `${k}: "goes_to: ${kind}" is not a kind of place (use: ${[...kinds, ANY].join(', ')})`);
    for (const id of o.opens || []) if (!(story.stories || []).some((s) => s.id === id)) gap(w, `${k}: "opens: ${id}" is not an arc`);
    for (const p of inspirationProblems(o)) gap(w, `${k}: ${p}`);
    if ((o.opens || []).length && blank(o.goal)) gap(w, `${k}: no "goal" (what the player sets out to do, in a few words)`);
    if ((o.opens || []).length && blank(o.unfinished)) gap(w, `${k}: no "## unfinished" (what is told when the walk ends before its arc does)`);
    if ((o.opens || []).length && !(story.endings || []).some((e) => (e.opening || []).includes(o.id) && (e.closed || []).some((id) => o.opens.includes(id)))) gap(w, `${k}: no ending is told when its arc is finished`);
    noDash(w, k, [o.name, o.opening, o.nowhere, o.goal, o.unfinished]);
  }
  if (!openingsFor(story, { kind: '' }).length) gap(FOLDER, `at least one opening has to fit every destination ("goes_to: [${ANY}]"): the kind of a street address is not known`);
  if (!openingsFor(story, null).length) gap(FOLDER, 'at least one opening needs "## with no destination", for a walk without one');
}
