import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readStory } from './10-read-the-writing.js';
import { findTheGaps } from './20-find-the-gaps.js';
import { PATTERNS } from '../30-tell-the-story/06-sift-the-log.js';
import { available } from '../30-tell-the-story/30-play-the-session.js';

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

test('every shape a walk can make has a storylet that comes up when the walk makes it', () => {
  const at = (place, level = 'success', withs = []) => ({ place, level, with: withs });
  const walk = (...events) => ({ walk: { events, path: [] } });
  const did = (kind, place = 'food') => ({ kind, place });
  const goals = (...log) => ({ goals: { log } });
  const made = {
    'water-twice': { log: [at('water'), at('water')] },
    'always-water': { log: [at('water'), at('water'), at('water')] },
    'dropped-three': goals({ status: 'dropped' }, { status: 'dropped' }, { status: 'dropped' }),
    'late-twice': goals({ status: 'dropped', why: 'late' }, { status: 'dropped', why: 'late' }),
    'cat-after-slip': { log: [at('green', 'slip'), at('food', 'success', ['cat'])] },
    'ines-twice': { log: [at('square', 'success', ['ines']), at('green', 'success', ['ines'])] },
    'ran-past-three': walk(did('passed'), did('passed'), did('passed')),
    'turned-back': walk(did('turned back')),
    'same-place-again': walk(did('returned')),
    'one-kind': walk(did('arrived'), did('arrived'), did('arrived')),
    'stood-still': walk(did('stood')),
    'walked-a-loop': walk(did('looped')),
    'slow-then-fast': walk(did('sped up')),
    'slow-twice': { log: [at('green', 'fail'), at('food', 'fail')] },
  };
  for (const p of PATTERNS) assert.ok(Object.keys(made).some((n) => n === p.name || (p.name.includes('<') && n === 'ines-twice')), p.name);
  const loose = story.stories.find((s) => s.id === 'noticed');
  const waiting = (more) => available({ done: [], log: [], round: 1, ...more }, story).filter((k) => k.startsWith('noticed/'));
  assert.deepEqual(waiting({}), []);
  for (const [name, more] of Object.entries(made)) {
    const b = loose.beats.find((x) => x.needs.includes(`noticed ${name}`));
    assert.ok(b && waiting(more).includes(b.key), name);
  }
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

