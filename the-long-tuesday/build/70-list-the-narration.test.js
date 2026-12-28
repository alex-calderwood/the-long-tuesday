import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readStory } from '../check/10-read-the-writing.js';
import { RiTa } from '../language/rita.js';
import { fillIn, useRita } from '../engine/44-choose-the-words.js';
import { nameOf, piecesOf } from '../ui/22-find-the-recording.js';
import { listTheNarration } from './70-list-the-narration.mjs';

const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));
const lines = listTheNarration(story, RiTa), byName = new Map(lines.map((l) => [l.name, l]));
const has = (t) => byName.has(nameOf(t)), split = (t) => [t];

test('whatever words are put in, all of the story has a recording; only a sentence with the destination in it does not', () => {
  useRita(RiTa);
  for (const pick of [0, 1, 99]) {
    const words = Object.fromEntries(story.words.map((w) => [w.name, w.words[Math.min(pick, w.words.length - 1)]]));
    const unread = (text, short) => piecesOf(fillIn(text, words).replace(/\$destination/g, 'DEST'), { has, split, short }).filter((p) => !p.clip && !p.text.includes('DEST')).map((p) => p.text);
    for (const b of story.stories.flatMap((s) => s.beats)) {
      assert.deepEqual([...unread(b.glimpse, true), ...unread(b.scene), ...unread(b.more), ...unread(b.more, true), ...b.callbacks.flatMap((c) => unread(c.text))], [], b.key);
    }
    for (const t of [...story.openings.flatMap((o) => [o.opening, o.nowhere, o.unfinished]), ...story.endings.map((e) => e.text)]) assert.deepEqual(unread(t), []);
  }
});
test('one person reads all of an arc, and each of the two has about half of them', () => {
  const who = story.stories.map((s) => new Set(s.beats.map((b) => byName.get(nameOf(piecesOf(b.recap && b.scene, { has, split }).find((p) => !/\$/.test(p.text)).text))?.reader).filter(Boolean)));
  assert.ok(who.every((w) => w.size <= 1), JSON.stringify(who.map((w) => [...w])));
  const michael = who.filter((w) => w.has('michael')).length;
  assert.ok(Math.abs(michael - who.length / 2) <= 1, `${michael} of ${who.length}`);
});
