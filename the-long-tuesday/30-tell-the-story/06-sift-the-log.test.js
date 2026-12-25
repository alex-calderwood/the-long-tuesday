import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, sift } from './06-sift-the-log.js';

const ev = (place, level = 'success', withs = [], key = 'a/1') => ({ kind: 'beat', key, place, level, with: withs });
const st = (log, goals = []) => ({ log, goals: { log: goals } });

test('always the water: the last three places were all water; two is a partial match', () => {
  assert.ok(sift(st([ev('green'), ev('water'), ev('water'), ev('water')])).includes('always-water'));
  const two = sift(st([ev('green'), ev('water'), ev('water')]));
  assert.ok(two.includes('water-twice') && !two.includes('always-water'));
  assert.ok(!sift(st([ev('water'), ev('water'), ev('green')])).includes('water-twice'));
});

test('three dropped goals in a row; two late arrivals', () => {
  const g = (status, why) => ({ id: 'x', status, why });
  assert.ok(sift(st([], [g('met'), g('dropped'), g('dropped'), g('dropped')])).includes('dropped-three'));
  assert.ok(!sift(st([], [g('dropped'), g('dropped'), g('met')])).includes('dropped-three'));
  assert.ok(sift(st([], [g('dropped', 'late'), g('met'), g('dropped', 'late')])).includes('late-twice'));
});

test('the same person at two kinds of place; the cat right after a slip', () => {
  assert.ok(sift(st([ev('square', 'success', ['ines']), ev('green'), ev('books', 'success', ['ines'])])).includes('ines-twice'));
  assert.ok(!sift(st([ev('square', 'success', ['ines']), ev('square', 'success', ['ines'])])).includes('ines-twice'));
  assert.ok(sift(st([ev('green', 'slip'), ev('corner', 'success', ['cat'])])).includes('cat-after-slip'));
  assert.ok(!sift(st([ev('green', 'slip'), ev('corner'), ev('corner', 'success', ['cat'])])).includes('cat-after-slip'));
});

test('every pattern has a name and words for the writer', () => {
  for (const p of PATTERNS) assert.ok(p.name && p.says, p.name);
});
