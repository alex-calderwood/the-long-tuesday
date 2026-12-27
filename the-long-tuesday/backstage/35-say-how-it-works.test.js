import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { howItWorks, wordsIn } from './35-say-how-it-works.js';
import { readStory } from '../check/10-read-the-writing.js';
import { PATTERNS } from '../engine/06-sift-the-log.js';
import { SALIENCE } from '../engine/30-play-the-session.js';
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';

const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));
const all = (parts) => JSON.stringify(parts);

// The table is left out: it names the storylets that wait on each pattern, so it grows with the writing.
test('the architecture is told in under 550 words, besides its tables', () => {
  const n = wordsIn(howItWorks(story).filter((x) => !x.table));
  assert.ok(n >= 300 && n <= 550, `${n} words`);
});
test('it covers each part, with every list and number taken from the code', () => {
  const parts = howItWorks(story);
  const text = all(parts);
  for (const re of [/storylet/i, /trigger/i, /glimpse/i, /open other arcs/i, /Sighting/, /hook/i, /keeping going/i, /noticed/i, /name/i, /carr/i, /goal/i, /ending/i]) assert.match(text, re);
  for (const p of PATTERNS) assert.ok(text.includes(p.name.replace('<person>', 'person')) || text.includes('-twice'), p.name);
  for (const k of PLACE_KINDS) assert.ok(text.includes(k), k);
  for (const n of Object.values(SALIENCE)) assert.ok(text.includes(String(n)), `salience ${n}`);
  assert.match(text, new RegExp(`${story.stories.flatMap((s) => s.beats).length} storylets`));
  assert.match(text, new RegExp(`${story.stories.length} arcs`));
});
test('a storylet that waits on a shape of the walk is listed beside it', () => {
  const st = tinyHub();
  st.stories[2].beats[0].needs = ['noticed stood-still'];
  const table = howItWorks(st).find((p) => p.table && p.table.head[0] === 'Name').table;
  assert.match(all(table.rows.find((r) => r[0] === 'stood-still')), /right\/1/);
  assert.match(all(table.rows.find((r) => r[0] === 'turned-back')), /none yet/);
});
test('no long dashes', () => assert.doesNotMatch(all(howItWorks(story)), /[\u2013\u2014]/));
