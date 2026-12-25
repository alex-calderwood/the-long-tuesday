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

test('the real story is big enough: fifty storylets or more in arcs of two or more, each with its source', () => {
  assert.ok(r.beatCount >= 50, `${r.beatCount} storylets`);
  for (const s of story.stories.filter((x) => !x.loose)) assert.ok(s.beats.length >= 2, `${s.id}: ${s.beats.length}`);
  assert.equal(r.withSource, r.beatCount);
  assert.ok(story.goals.length >= 12 && story.endings.length >= 1);
});

test('people come back: everybody in a storylet is in two or more', () => {
  const inSome = story.people.filter((p) => r.appearances[p.id]);
  assert.ok(inSome.length >= 4);
  for (const p of inSome) assert.ok(r.appearances[p.id] >= 2, p.id);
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

