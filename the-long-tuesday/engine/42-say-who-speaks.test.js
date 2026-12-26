import { test } from 'node:test';
import assert from 'node:assert/strict';
import { takeOutTheMarks, oneLine } from './42-say-who-speaks.js';

const lines = (text) => takeOutTheMarks(text).talk.map((t) => [t.by, t.words]);

test('the mark is taken out of the text, and the line knows its speaker', () => {
  const r = takeOutTheMarks('He looks at the date.\n\n[teo] "Got it," he says. "Do you have last Thursday?"');
  assert.equal(r.text, 'He looks at the date.\n\n"Got it," he says. "Do you have last Thursday?"');
  assert.deepEqual(r.talk, [{ in: '"Got it," he says. "Do you have last Thursday?"', by: 'teo', words: 'Got it. Do you have last Thursday?', quotes: 2 }]);
});
test('a quotation in the middle of a paragraph, and a speaker in plain words', () => {
  const r = takeOutTheMarks('A phone rings. [a customer] "Is that you?" she says.');
  assert.equal(r.text, 'A phone rings. "Is that you?" she says.');
  assert.deepEqual(lines('A phone rings. [a customer] "Is that you?" she says.'), [['a customer', 'Is that you?']]);
});
test('two speakers in one paragraph are two lines, and a mark does not reach the next paragraph', () => {
  assert.deepEqual(lines('[dot] "No car," says Dot. [wendell] "None?" he asks. "Not one?"\n\n"Six fish."'), [['dot', 'No car.'], ['wendell', 'None? Not one?'], ['', 'Six fish.']]);
});
test('curly quotation marks count too', () => assert.deepEqual(lines('[teo] \u201CGot it,\u201D he says.'), [['teo', 'Got it.']]));
test('what stood around the words closes up the way a person would write it', () => {
  assert.equal(oneLine(["There's a brass pipe,", 'with a draft in it.']), "There's a brass pipe, with a draft in it.");
  assert.equal(oneLine(['Teo,', 'who else?']), 'Teo, who else?');
  assert.equal(oneLine(['Honey,', 'Lentils.', 'Pond.']), 'Honey. Lentils. Pond.');
  assert.equal(oneLine(['I felt', 'nothing']), 'I felt nothing.');
});
test('text with no talk, and brackets that are not a mark, are left as they are', () => {
  assert.deepEqual(takeOutTheMarks('A bus goes by.'), { text: 'A bus goes by.', talk: [] });
  assert.equal(takeOutTheMarks('[teo] He looks up.').text, '[teo] He looks up.');
  assert.deepEqual(takeOutTheMarks(''), { text: '', talk: [] });
});
