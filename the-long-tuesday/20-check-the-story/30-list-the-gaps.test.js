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

test('the real micro-events: at least thirty, in whole arcs, each with its own drawing, text and a person from the cast', () => {
  const f = story.fragments;
  assert.ok(f.length >= 30, `${f.length} micro-events`);
  assert.ok(story.arcs.length >= 6, `${story.arcs.length} arcs`);
  assert.equal(new Set(f.map((x) => x.icon)).size, f.length, 'no two micro-events share a drawing');
  assert.ok(f.every((x) => /soft/.test(x.icon)), 'every drawing is two-tone');
  assert.equal(new Set(f.map((x) => x.id)).size, f.length);
  // Somebody who came with the new format is in its storylets, not in these.
  const people = new Set([...f, ...story.stories.flatMap((s) => s.beats).filter((b) => b.isScene)].flatMap((x) => x.with));
  for (const p of story.people) assert.ok(people.has(p.id), `${p.id} is in no micro-event and no new storylet`);
  assert.ok(f.filter((x) => x.needs.length || x.takes.length).length >= 3, 'some micro-events wait on earlier ones or on state');
});

test('the real micro-events serve every kind of position, and between them most kinds of place', () => {
  const f = story.fragments;
  for (const pos of ['opening', 'development', 'turn', 'closure']) assert.ok(f.filter((x) => x.at === pos).length >= 8, pos);
  const kinds = new Set(f.flatMap((x) => x.fits));
  assert.ok(kinds.size >= 8, [...kinds].join(','));
});
