import test from 'node:test';
import assert from 'node:assert/strict';
import { moveItem, dropAt, shifts } from './51-drag-to-reorder.js';

const rows = [{ top: 0, height: 60 }, { top: 60, height: 60 }, { top: 120, height: 90 }, { top: 210, height: 60 }];
test('a row moved in a list takes the place it is dropped in', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(moveItem(['a', 'b'], 1, 1), ['a', 'b']);
});
const even = [0, 60, 120, 180].map((top) => ({ top, height: 60 }));
test('it has passed a row below once its bottom edge is past that row\'s middle, and a row above once its top edge is', () => {
  assert.equal(dropAt(rows, 0, 0), 0);
  assert.equal(dropAt(rows, 2, 0), 2);
  assert.equal(dropAt(rows, 0, 29), 0);
  assert.equal(dropAt(rows, 0, 31), 1);
  assert.equal(dropAt(rows, 3, -44), 3);
  assert.equal(dropAt(rows, 3, -46), 2);
});
test('stopped at the end of the list it is last, and at the start first, whatever the rows\' heights', () => {
  // The row is stopped where it lies on the last or the first: the farthest it can be moved.
  const least = (r, from) => r[0].top - r[from].top, most = (r, from) => r.at(-1).top + r.at(-1).height - r[from].top - r[from].height;
  for (const r of [even, rows]) for (let from = 0; from < r.length; from++) {
    if (from < r.length - 1) assert.equal(dropAt(r, from, most(r, from)), r.length - 1, `down from ${from}`);
    if (from > 0) assert.equal(dropAt(r, from, least(r, from)), 0, `up from ${from}`);
  }
});
test('the others make room by its height', () => {
  assert.deepEqual(shifts(rows, 0, 2), [0, -60, -60, 0]);
  assert.deepEqual(shifts(rows, 3, 0), [60, 60, 60, 0]);
  assert.deepEqual(shifts(rows, 1, 1), [0, 0, 0, 0]);
});
