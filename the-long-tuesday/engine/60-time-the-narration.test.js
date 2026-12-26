import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spreadLines } from './60-time-the-narration.js';

test('lines are spread evenly through the set, none at the very start or end', () => {
  const t = spreadLines(60, ['a', 'b', 'c']);
  assert.deepEqual(t.map((x) => x.at), [15, 30, 45]);
  assert.deepEqual(t.map((x) => x.text), ['a', 'b', 'c']);
});
test('a short set squeezes the lines together but keeps them in order', () => {
  const t = spreadLines(4, ['a', 'b', 'c']);
  assert.deepEqual(t.map((x) => x.at), [1, 2, 3]);
});
test('no lines, no schedule', () => {
  assert.deepEqual(spreadLines(30, []), []);
});
