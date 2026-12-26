import { test } from 'node:test';
import assert from 'node:assert/strict';
import { properName, mentions } from './09-know-the-names.js';

test('"The cat" is a description anybody can use; "Teo" and "The Clerk" are names to be learned', () => {
  assert.equal(properName({ name: 'Teo' }), 'Teo');
  assert.equal(properName({ name: 'The Clerk' }), 'Clerk');
  for (const name of ['The cat', 'The mail carrier', '']) assert.equal(properName({ name }), '', name);
});
test('a name counts only as a whole word, as written', () => {
  const teo = { name: 'Teo' };
  assert.ok(mentions('"Teo," she says.', teo) && mentions("Teo's radio", teo));
  assert.ok(!mentions('Teodora waves. A clerk nods.', teo) && !mentions('A clerk nods.', { name: 'The Clerk' }));
});
