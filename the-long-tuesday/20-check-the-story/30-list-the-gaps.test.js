import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readStory } from './10-read-the-writing.js';
import { findTheGaps } from './20-find-the-gaps.js';

const story = readStory(fileURLToPath(new URL('../10-write-the-story', import.meta.url)));
const r = findTheGaps(story);

test('the real story has nothing missing', () => {
  assert.deepEqual(r.gaps.map((g) => `${g.what} [${g.where}]`), []);
});

test('the real story is big enough: 8 or more small stories of 3 to 5 beats, well over 150 passages', () => {
  assert.ok(story.stories.filter((x) => !x.loose).length >= 8, `${story.stories.length} stories`);
  for (const s of story.stories.filter((x) => !x.loose)) assert.ok(s.beats.length >= 3 && s.beats.length <= 5, `${s.id}: ${s.beats.length} beats`);
  assert.ok(r.passageTotal > 150, `${r.passageTotal} passages`);
});

test('at least four people come back, and the one who appears most is in more beats than anyone', () => {
  const recurring = story.people.filter((p) => (r.appearances[p.id] || 0) >= 2);
  assert.ok(recurring.length >= 4, `${recurring.length} recurring`);
  const most = story.people.filter((p) => p.appearsMost);
  assert.equal(most.length, 1);
  const others = story.people.filter((p) => !p.appearsMost).map((p) => r.appearances[p.id] || 0);
  assert.ok(r.appearances[most[0].id] > Math.max(...others));
});

test('no pairs and no things to combine are left in play', () => {
  assert.equal(story.pairs, undefined);
  assert.equal(story.clues, undefined);
});

test('every person and story has its own icon, and no two are the same drawing', () => {
  const icons = [...story.people, ...story.stories].map((x) => x.icon);
  assert.ok(icons.every((i) => i && i.startsWith('<svg')));
  assert.equal(new Set(icons).size, icons.length);
});
