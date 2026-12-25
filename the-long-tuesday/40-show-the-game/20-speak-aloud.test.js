import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunk } from './20-speak-aloud.js';

test('short text is one chunk', () => {
  assert.deepEqual(chunk('Hello there.'), ['Hello there.']);
});
test('paragraphs are spoken separately', () => {
  assert.deepEqual(chunk('One.\n\nTwo.'), ['One.', 'Two.']);
});
test('long text is cut at sentence ends, never mid-sentence, into chunks of at most 220 characters', () => {
  const s = 'This is a sentence of a fair length, enough to matter. ';
  const parts = chunk(s.repeat(10).trim());
  assert.ok(parts.length > 1);
  for (const p of parts) { assert.ok(p.length <= 220); assert.ok(p.endsWith('.')); }
  assert.equal(parts.join(' '), s.repeat(10).trim());
});
test('empty text is nothing to say', () => {
  assert.deepEqual(chunk(''), []);
});
