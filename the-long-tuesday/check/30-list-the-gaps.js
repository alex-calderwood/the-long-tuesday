// npm run check: lists every missing piece of writing and what is still to be rewritten. Exits 1 if anything is missing.
import { fileURLToPath } from 'node:url';
import { readStory } from './10-read-the-writing.js';
import { findTheGaps } from './20-find-the-gaps.js';
import { unclearTitle } from './24-find-the-scene-gaps.js';
import { PATTERNS } from '../engine/06-sift-the-log.js';
import { findButtonChoices, readPageSources } from './40-refuse-button-choices.js';

const dir = fileURLToPath(new URL('../story', import.meta.url));
const story = readStory(dir);
const r = findTheGaps(story);
// A story choice is made only by going to a place or by turning: the page may have no button that makes one.
for (const b of findButtonChoices(readPageSources(fileURLToPath(new URL('../ui', import.meta.url))))) r.gaps.push({ what: `Refused on the page: ${b.what}`, where: b.file });

console.log(`${r.storyCount} arcs, ${r.beatCount} storylets, ${story.people.length} people, ${story.exercises.length} moves, ${story.endings.length} endings, ${(story.goals || []).length} goals.`);
console.log(`Storylets: ${r.beatCount}, ${r.withInspiration} with an inspiration and ${r.beatCount - r.withInspiration} without.`);
for (const e of story.endings) console.log(`Ending: ${e.name}, from ${e.inspiration || 'nothing yet'}${e.by ? ` by ${e.by}` : ''}.`);
const waitedOn = new Set(story.stories.flatMap((s) => s.beats.flatMap((b) => b.needs || [])));
const idle = PATTERNS.filter((p) => !p.name.includes('<') && !waitedOn.has(`noticed ${p.name}`));
if (idle.length) console.log(`Shapes of a walk that no storylet waits on yet: ${idle.map((p) => p.name).join(', ')}.`);
if (r.unused.length) console.log(`People no storylet has yet: ${r.unused.join(', ')}.`);
console.log(`Who comes back: ${story.people.filter((p) => r.appearances[p.id]).map((p) => `${p.name} ${r.appearances[p.id]}`).join(', ')}.`);
const unclear = story.stories.flatMap((s) => s.beats).map((b) => ({ b, why: unclearTitle(b.promise) })).filter((x) => x.why);
if (unclear.length) console.log(`Titles to look at again (advice only):\n${unclear.map(({ b, why }) => `  - ${b.key} "${b.promise}" ${why}`).join('\n')}`);
if (r.gaps.length === 0) {
  console.log('Nothing is missing.');
} else {
  console.log(`\n${r.gaps.length} gap(s):`);
  for (const g of r.gaps) console.log(`  - ${g.what}${g.where ? `   [${g.where}]` : ''}`);
  process.exit(1);
}
