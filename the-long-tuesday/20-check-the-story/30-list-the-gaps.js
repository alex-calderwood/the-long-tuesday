// npm run check: lists every missing piece of writing and what is still to be rewritten. Exits 1 if anything is missing.
import { fileURLToPath } from 'node:url';
import { readStory } from './10-read-the-writing.js';
import { findTheGaps } from './20-find-the-gaps.js';
import { PATTERNS } from '../30-tell-the-story/06-sift-the-log.js';
import { findButtonChoices, readPageSources } from './40-refuse-button-choices.js';

const dir = fileURLToPath(new URL('../10-write-the-story', import.meta.url));
const story = readStory(dir);
const r = findTheGaps(story);
// A story choice is made only by going to a place or by turning: the page may have no button that makes one.
for (const b of findButtonChoices(readPageSources(fileURLToPath(new URL('../40-show-the-game', import.meta.url))))) r.gaps.push({ what: `Refused on the page: ${b.what}`, where: b.file });

console.log(`${r.storyCount} arcs, ${r.beatCount} storylets, ${story.people.length} people, ${story.exercises.length} moves, ${story.endings.length} endings, ${(story.goals || []).length} goals.`);
const n = r.storylets;
console.log(`Storylets: ${n.total}, ${n.withSource} with a source and ${n.withoutSource} without.`);
const left = (kind) => r.toWrite.filter((x) => x.kind === kind);
console.log(`Still to be rewritten: ${left('beat').length} old beats, ${left('fragment').length} micro-events.`);
if (left('goal').length) console.log(`Goals still to get their own sentences (reached, missed, and late for a timed one): ${left('goal').length} of ${story.goals.length}.`);
const idle = PATTERNS.filter((p) => p.unused && !story.stories.some((s) => s.beats.some((b) => (b.needs || []).includes(`noticed ${p.name}`))));
if (idle.length) console.log(`Shapes of a walk that no storylet waits on yet: ${idle.map((p) => p.name).join(', ')}.`);
console.log(`Old beat writing: ${r.passageDone} of ${r.passageTotal} passages (a lead, three levels and a recap per old beat).`);
console.log(`Micro-events: ${(story.fragments || []).length} in ${(story.arcs || []).length} arcs (${(story.fragments || []).filter((f) => f.at === 'closure').length} closures, each arc told in four steps).`);
console.log(`Who comes back: ${story.people.map((p) => `${p.name} ${r.appearances[p.id] || 0}`).join(', ')}.`);
if (r.gaps.length === 0) {
  console.log('Nothing is missing.');
} else {
  console.log(`\n${r.gaps.length} gap(s):`);
  for (const g of r.gaps) console.log(`  - ${g.what}${g.where ? `   [${g.where}]` : ''}`);
  process.exit(1);
}
