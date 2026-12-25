// npm run check: lists every missing piece of writing. Exits 1 if any.
import { fileURLToPath } from 'node:url';
import { readStory } from './10-read-the-writing.js';
import { findTheGaps } from './20-find-the-gaps.js';

const dir = fileURLToPath(new URL('../10-write-the-story', import.meta.url));
const story = readStory(dir);
const r = findTheGaps(story);

console.log(`${r.storyCount} stories, ${r.beatCount} beats, ${story.people.length} people, ${story.exercises.length} moves, ${story.endings.length} endings, ${(story.goals || []).length} goals.`);
console.log(`Beat writing: ${r.passageDone} of ${r.passageTotal} passages (a lead, three levels and a recap per beat).`);
console.log(`Who comes back: ${story.people.map((p) => `${p.name} ${r.appearances[p.id] || 0}`).join(', ')}.`);
if (r.gaps.length === 0) {
  console.log('Nothing is missing.');
} else {
  console.log(`\n${r.gaps.length} gap(s):`);
  for (const g of r.gaps) console.log(`  - ${g.what}${g.where ? `   [${g.where}]` : ''}`);
  process.exit(1);
}
