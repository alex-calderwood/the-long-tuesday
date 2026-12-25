import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTheGaps } from './20-find-the-gaps.js';
import { smallStory } from './20-a-small-story.fixture.js';
import { findFragmentGaps, MIN_FRAGMENTS } from './22-find-the-fragment-gaps.js';

const ICON = '<svg viewBox="0 0 64 64"><path d="M1 1" class="soft"/></svg>';
const POS = ['opening', 'development', 'turn', 'closure'];
// Eight arcs of four steps and one fragment each, plus a second fragment for the first position: 40 fragments in all, ten arcs.
function withFragments(more = (f) => f) {
  const out = [];
  for (let a = 0; a < 10; a++) for (let i = 0; i < 4; i++) out.push(more({ id: `a${a}-${i}`, arcs: [`a${a}`], at: POS[i], fits: ['green'], with: ['cat'], needs: [], after: [], takes: [], gives: [], sets: [], settles: i === 3, text: `Text ${a} ${i}.`, icon: ICON, file: `37-chain-the-fragments/a${a}/${i}.md` }));
  const arcs = [...new Set(out.flatMap((f) => f.arcs))].map((id) => ({ id, name: id, file: `37-chain-the-fragments/${id}/arc.md` }));
  return { ...smallStory(), fragments: out, arcs };
}
const gapsOf = (s) => findTheGaps(s).gaps.map((g) => g.what);
const has = (s, ...res) => gapsOf(s).some((w) => res.every((re) => re.test(w)));

test('forty fragments in ten whole arcs have no gaps, and a story with no fragments at all is left alone', () => {
  assert.deepEqual(gapsOf(withFragments()), []);
  assert.deepEqual(gapsOf(smallStory()), []);
  assert.equal(MIN_FRAGMENTS, 30);
});

test('fewer than thirty fragments is a gap', () => {
  const s = withFragments();
  s.fragments = s.fragments.slice(0, 28);
  assert.ok(has(s, /at least 30/));
});

test('a fragment with no text, no icon, an unknown position, an unknown place or nobody known is a gap', () => {
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, text: '' } : f)), /a0-0/, /no "text"/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, icon: '' } : f)), /a0-0/, /no icon, draw it as 37-chain-the-fragments\/a0\/0\.svg/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, icon: '<svg><script/></svg>' } : f)), /a0-0/, /icon/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, at: 'middle' } : f)), /a0-0/, /opening, development, turn or closure/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, fits: ['moon'] } : f)), /a0-0/, /moon is not a kind of place/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, fits: [] } : f)), /a0-0/, /fits/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, with: ['nobody'] } : f)), /a0-0/, /nobody is nobody/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-0' ? { ...f, text: 'A\u2014B.' } : f)), /a0-0/, /dash/));
});

test('an id used twice, or none, is a gap', () => {
  assert.ok(has(withFragments((f) => (f.id === 'a0-1' ? { ...f, id: 'a0-0' } : f)), /a0-0: id used twice/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-1' ? { ...f, id: '' } : f)), /has no id/));
});

test('an arc that lacks a position, or whose only fragment at a position has strings, could stall: a gap', () => {
  const s = withFragments(); s.fragments = s.fragments.filter((f) => f.id !== 'a3-2');
  assert.ok(has(s, /arc a3/, /turn/, /no fragment/));
  assert.ok(has(withFragments((f) => (f.id === 'a2-1' ? { ...f, needs: ['round >= 2'] } : f)), /arc a2/, /development/, /no strings/));
  assert.ok(has(withFragments((f) => (f.id === 'a2-1' ? { ...f, takes: ['x'] } : f)), /arc a2/, /development/, /no strings/));
});

test('an arc must be closable from anywhere: a closure with "settles: yes" and no strings', () => {
  assert.ok(has(withFragments((f) => (f.id === 'a4-3' ? { ...f, settles: false } : f)), /arc a4/, /settles/));
});

test('"needs" is read like any other condition; "after" must name an earlier fragment of the same arc; "takes" must be given earlier', () => {
  assert.ok(has(withFragments((f) => (f.id === 'a0-2' ? { ...f, needs: ['visited moon'] } : f)), /a0-2/, /moon is not a kind of place/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-2' ? { ...f, needs: ['met nobody'] } : f)), /a0-2/, /nobody/));
  const plain = withFragments((f) => (f.id === 'a0-2' ? { ...f, needs: ['visited green', 'noticed water-twice'] } : f));
  plain.fragments.push({ ...plain.fragments.find((f) => f.id === 'a0-2'), id: 'a0-2b', needs: [], file: '37-chain-the-fragments/a0/2b.md' });
  assert.deepEqual(gapsOf(plain), []);
  assert.ok(has(withFragments((f) => (f.id === 'a0-2' ? { ...f, after: ['zz'] } : f)), /a0-2/, /after/, /zz/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-1' ? { ...f, after: ['a0-2'] } : f)), /a0-1/, /earlier/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-1' ? { ...f, after: ['a1-0'] } : f)), /a0-1/, /same arc/));
  assert.ok(has(withFragments((f) => (f.id === 'a0-2' ? { ...f, takes: ['key'] } : f)), /a0-2/, /takes "key"/));
  assert.deepEqual(gapsOf(withFragments((f) => (f.id === 'a0-0' ? { ...f, gives: ['key'] } : f.id === 'a0-2' ? { ...f, takes: ['key'] } : f))).filter((w) => /a0-2/.test(w)), []);
});

test('a flag that a fragment "sets" can be waited on by a beat', () => {
  const s = withFragments((f) => (f.id === 'a0-0' ? { ...f, sets: ['lamp-lit'] } : f));
  s.stories[0].beats[1].needs = ['lamp-lit'];
  assert.deepEqual(gapsOf(s), []);
});

test('a fragment of two arcs counts for both, and an arc named by a fragment but not described is a gap', () => {
  const s = withFragments((f) => (f.id === 'a0-0' ? { ...f, arcs: ['a0', 'a1'] } : f));
  assert.deepEqual(gapsOf(s), []);
  const t = withFragments((f) => (f.id === 'a0-0' ? { ...f, arcs: ['a0', 'zzz'] } : f));
  t.arcs = t.arcs.filter((a) => a.id !== 'zzz');
  assert.ok(has(t, /a0-0/, /zzz/, /not an arc/));
});

test('findFragmentGaps reports nothing for a story with no fragments', () => {
  assert.deepEqual(findFragmentGaps({ fragments: undefined }, {}), []);
});
