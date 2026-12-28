import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameOf, piecesOf } from './22-find-the-recording.js';

const split = (t) => [t];
test('a passage has one name, whatever its spacing, and another as soon as a word changes', () => {
  assert.equal(nameOf('The soup is on.'), nameOf(' The  soup\nis on. '));
  assert.notEqual(nameOf('The soup is on.'), nameOf('The soup is off.'));
  assert.match(nameOf('The soup is on.'), /^[0-9a-z]{11}$/);
});
test('a paragraph with a recording is played whole', () => {
  const got = piecesOf('One. Two.\n\nThree.', { has: (t) => t === 'One. Two.', split });
  assert.deepEqual(got, [{ text: 'One. Two.', clip: true }, { text: 'Three.', clip: false }]);
});
test('with recordings of its sentences only, the device reads just the ones between, such as a street name', () => {
  const got = piecesOf('On your left, Elm Street. A dog waits. Turn left to go there, or keep going.', { has: (t) => t === 'A dog waits.', split });
  assert.deepEqual(got.map((p) => p.clip), [false, true, false]);
});
test('short: what can be cut off goes a sentence at a time, also when the paragraph is recorded', () => {
  assert.deepEqual(piecesOf('One. Two.', { has: () => true, split, short: true }).map((p) => p.text), ['One.', 'Two.']);
});
