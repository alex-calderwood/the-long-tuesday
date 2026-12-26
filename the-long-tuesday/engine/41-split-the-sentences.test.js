import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sentencesOf, spokenLines } from './41-split-the-sentences.js';

test('sentences end at a full stop, a question or an exclamation', () => {
  assert.deepEqual(sentencesOf('One. Two? Three!\n\nFour.'), ['One.', 'Two?', 'Three!', 'Four.']);
});
test('a quotation is never cut in two, and its speaker stays with it', () => {
  assert.deepEqual(sentencesOf('He looks at the date. "Got it," he says. "Do you have last Thursday?" She does not.'), ['He looks at the date.', '"Got it," he says.', '"Do you have last Thursday?"', 'She does not.']);
  assert.deepEqual(sentencesOf('"No. Not today," she says. He goes.'), ['"No. Not today," she says.', 'He goes.']);
  assert.deepEqual(sentencesOf('"Late," he says, "on two of them." He leaves.'), ['"Late," he says, "on two of them."', 'He leaves.']);
  assert.deepEqual(sentencesOf('"Is it raining?" asks Teo. It is.'), ['"Is it raining?" asks Teo.', 'It is.']);
  assert.deepEqual(sentencesOf('"Is it raining?" Teo asks. It is.'), ['"Is it raining?" Teo asks.', 'It is.']);
});
test('curly quotes work too, and an open quotation does not run into the next paragraph', () => {
  assert.deepEqual(sentencesOf('\u201CWait. Stop.\u201D He stops.'), ['\u201CWait. Stop.\u201D', 'He stops.']);
  assert.deepEqual(sentencesOf('"Wait. Stop.\n\nHe stops. He goes.'), ['"Wait.', 'Stop.', 'He stops.', 'He goes.']);
});
test('titles and initials do not end a sentence', () => {
  assert.deepEqual(sentencesOf('Mr. Bell is here. Dr. Faustroll is not.'), ['Mr. Bell is here.', 'Dr. Faustroll is not.']);
});
test('the spoken lines are the sentences that hold a quotation, as written', () => {
  assert.deepEqual(spokenLines('He looks at the date.\n\n"Got it," he says. He goes.\n\nIt\'s the dogs\' bowl.'), ['"Got it," he says.']);
});
