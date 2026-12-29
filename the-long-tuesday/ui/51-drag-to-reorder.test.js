import test from 'node:test';
import assert from 'node:assert/strict';
import { moveItem, dropAt, shifts } from './51-drag-to-reorder.js';

const rows = [{ top: 0, height: 60 }, { top: 60, height: 60 }, { top: 120, height: 90 }, { top: 210, height: 60 }];
test('a row moved in a list takes the place it is dropped in', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(moveItem(['a', 'b'], 1, 1), ['a', 'b']);
});
test('it goes where its middle is, past the middle of each row it crosses, first to last and last to first', () => {
  assert.equal(dropAt(rows, 0, 0), 0);
  assert.equal(dropAt(rows, 0, 59), 0);
  assert.equal(dropAt(rows, 0, 61), 1);
  assert.equal(dropAt(rows, 0, 1000), 3);
  assert.equal(dropAt(rows, 3, -1000), 0);
  assert.equal(dropAt(rows, 3, -110), 2);
});
test('the others make room by its height', () => {
  assert.deepEqual(shifts(rows, 0, 2), [0, -60, -60, 0]);
  assert.deepEqual(shifts(rows, 3, 0), [60, 60, 60, 0]);
  assert.deepEqual(shifts(rows, 1, 1), [0, 0, 0, 0]);
});
