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

test('three dropped goals in a row', () => {
  const g = (status, why) => ({ id: 'x', status, why });
  assert.ok(sift(st([], [g('met'), g('dropped'), g('dropped'), g('dropped')])).includes('dropped-three'));
  assert.ok(!sift(st([], [g('dropped'), g('dropped'), g('met')])).includes('dropped-three'));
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

// ---- shapes read off the real walk ----
const walk = (...events) => ({ log: [], walk: { events: events.map((e) => (typeof e === 'string' ? { kind: e } : e)), path: [] } });
const went = (kind, place = 'food', name = 'X') => ({ kind, place, name });

test('ran past three: the last three places you came near were all run past', () => {
  const p = went('passed');
  assert.ok(sift(walk(went('arrived'), p, went('glimpsed'), p, p)).includes('ran-past-three'));
  assert.ok(!sift(walk(p, p)).includes('ran-past-three'));
  assert.ok(!sift(walk(p, p, went('arrived'), p)).includes('ran-past-three'));
});
test('kept going past two things, in a row or not', () => {
  assert.ok(sift(walk(went('passed'), went('arrived'), went('passed'))).includes('passed-twice'));
  assert.ok(!sift(walk(went('passed'), went('arrived'))).includes('passed-twice'));
});
test('turned back for something, came back to a place whose scene was told, stood still, walked a loop, slowly and then fast', () => {
  for (const [kind, name] of [['turned back', 'turned-back'], ['returned', 'same-place-again'], ['stood', 'stood-still'], ['looped', 'walked-a-loop'], ['sped up', 'slow-then-fast']]) {
    assert.ok(sift(walk(went('arrived'), kind)).includes(name), name);
    assert.ok(!sift(walk(went('arrived'))).includes(name), name);
  }
});
test('kept to one kind of place: every arrival so far, three or more, was at the same kind', () => {
  const a = (place) => went('arrived', place);
  assert.ok(sift(walk(a('food'), a('food'), a('food'))).includes('one-kind'));
  assert.ok(!sift(walk(a('food'), a('food'))).includes('one-kind'));
  assert.ok(!sift(walk(a('green'), a('food'), a('food'), a('food'))).includes('one-kind'));
});
test('came slowly twice: two scenes reached well under the pace; it is something to notice, never an end', () => {
  assert.ok(sift(st([ev('green', 'fail'), ev('food'), ev('green', 'fail')])).includes('slow-twice'));
  assert.ok(!sift(st([ev('green', 'fail'), ev('food', 'slip')])).includes('slow-twice'));
});
test('a session from before the walk was logged sifts without trouble; every name is used once', () => {
  assert.deepEqual(sift({ log: [] }), []);
  assert.equal(new Set(PATTERNS.map((p) => p.name)).size, PATTERNS.length);
  for (const p of PATTERNS) assert.match(p.says, /^[a-z].*[^.]$/, `${p.name} is one plain sentence`);
});
test('the patterns made with the body are marked as triggers, the ones about what has happened are not', () => {
  const body = PATTERNS.filter((p) => p.trigger).map((p) => p.name);
  for (const n of ['turned-back', 'stood-still', 'ran-past-three', 'always-water', 'walked-a-loop']) assert.ok(body.includes(n), n);
  for (const n of ['dropped-three', 'cat-after-slip', '<person>-twice']) assert.ok(!body.includes(n), n);
});
