import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asScript, isInside } from './43-lay-out-the-script.js';
import { readStory } from '../check/10-read-the-writing.js';

test('what is said goes under the speaker, and "he says" in brackets where it stood', () => {
  assert.deepEqual(asScript('"Got it," he says. "Do you have last Thursday?"', ['teo', 'teo']), [{ by: 'teo', parts: [{ say: 'Got it.' }, { aside: 'he says' }, { say: 'Do you have last Thursday?' }] }]);
  assert.deepEqual(asScript('"There\'s a pipe," she says, "with a draft in it."', ['a', 'a'])[0].parts.map((p) => p.say || p.aside), ["There's a pipe,", 'she says', 'with a draft in it.']);
  assert.deepEqual(asScript('"That\'s my brother," Teo tells the crowd.', ['teo'])[0].parts[1], { aside: 'Teo tells the crowd' });
});
test('what happens around the talk is an action of its own', () => {
  assert.deepEqual(asScript('A phone rings. "Is that you?" she says. She sits down.', ['x']), ['A phone rings.', { by: 'x', parts: [{ say: 'Is that you?' }, { aside: 'she says' }] }, 'She sits down.']);
  assert.deepEqual(asScript('A bus goes by.'), ['A bus goes by.']);
  assert.deepEqual(asScript(''), []);
});
test('two speakers in one paragraph are two speeches', () => assert.deepEqual(asScript('"No car," says Dot. "None?" he asks.', ['dot', 'wendell']).map((x) => x.by), ['dot', 'wendell']));
test('every word of every storylet is still there, in order, and every speech has a speaker', () => {
  const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
  for (const s of readStory('story').stories) for (const b of s.beats) for (const text of [b.glimpse, b.scene, b.more, ...b.callbacks.map((c) => c.text)]) for (const p of String(text || '').split('\n\n')) {
    const by = b.talk.filter((t) => t.in === p).flatMap((t) => Array(t.quotes).fill(t.by));
    const parts = asScript(p, by);
    assert.deepEqual(parts.flatMap((x) => (typeof x === 'string' ? words(x) : x.parts.flatMap((y) => words(y.say ?? y.aside)))), words(p), `${b.key}: ${p}`);
    for (const x of parts) if (typeof x === 'object') assert.ok(x.by, `${b.key}: ${p}`);
  }
});
test('a scene is inside when the player is', () => {
  for (const t of ['You are in a café, next to three people.', 'You are at the counter of a shop.', 'You are inside the door of a café.', 'You are in a library.']) assert.ok(isInside(t), t);
  for (const t of ['You are outside a café.', 'You are on the corner.', 'You are at the entrance to a subway station.', 'You are in a long line.', '']) assert.ok(!isInside(t), t);
});
