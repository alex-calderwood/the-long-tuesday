import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCondition, CONDITION_FORMS } from './05-read-a-condition.js';

test('the new conditions: a name learned, a thing carried, an arc opened, a kind of place run past', () => {
  assert.deepEqual(parseCondition('named teo'), { type: 'named', person: 'teo' });
  assert.deepEqual(parseCondition('carrying soup-can'), { type: 'carrying', thing: 'soup-can' });
  assert.deepEqual(parseCondition('opened other-arc'), { type: 'opened', story: 'other-arc' });
  assert.deepEqual(parseCondition('passed food'), { type: 'passed', kind: 'food' });
  assert.deepEqual(parseCondition('not carrying can'), { type: 'not', inner: { type: 'carrying', thing: 'can' } });
});
test('"## if fail" is about how you came, not a flag', () => {
  for (const level of ['success', 'slip', 'fail']) assert.deepEqual(parseCondition(level), { type: 'level', level });
  assert.deepEqual(parseCondition('cat-out'), { type: 'flag', flag: 'cat-out' });
});
test('every form is listed for the writers', () => {
  for (const f of ['named', 'carrying', 'opened', 'passed']) assert.ok(CONDITION_FORMS.some((x) => x.startsWith(f)), f);
});
