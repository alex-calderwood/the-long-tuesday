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

// ---- the queue ----
import { makeVoice } from './20-speak-aloud.js';
// A pretend browser voice: one utterance at a time, finished by hand.
const rig = () => {
  const synth = { said: [], cancelled: 0, speaking: false, pending: false, speak(u) { this.said.push(u.text); this.now = u; this.speaking = true; }, cancel() { this.cancelled++; this.speaking = false; this.now = null; }, finish() { const u = this.now; this.speaking = false; this.now = null; if (u) u.onend(); } };
  let time = 0;
  const voice = makeVoice(synth, { Utterance: class { constructor(t) { this.text = t; } }, now: () => time });
  return { synth, voice, pass: (ms) => { time += ms; voice.tick(); } };
};
test('what is about a place is given to the phone a sentence at a time, so leaving stops it at the end of a sentence', () => {
  const { synth, voice } = rig();
  voice.speak('One here. "Two. Still two," she says. Three here.', { about: 'a/1' });
  assert.deepEqual(synth.said, ['One here.']);
  synth.finish();
  assert.deepEqual(synth.said, ['One here.', '"Two. Still two," she says.']);
  voice.speak('A way on.', { queue: true });
  assert.equal(voice.drop('a/1'), 'Three here.', 'it hands back what was not said');
  assert.equal(synth.cancelled, 1, 'only the first, for a fresh start: the sentence being spoken is not cut off');
  assert.ok(voice.isSpeaking());
  synth.finish();
  assert.equal(synth.said.at(-1), 'A way on.');
  synth.finish();
  assert.ok(!voice.isSpeaking());
  assert.equal(voice.drop('a/1'), '');
});
test('first: true goes ahead of what is waiting; quiet: true drops what is waiting and lets the sentence finish', () => {
  const { synth, voice } = rig();
  voice.speak('Now.'); voice.speak('Later.', { queue: true });
  voice.speak('See this.', { first: true, about: 'b/1' });
  synth.finish(); synth.finish();
  assert.deepEqual(synth.said, ['Now.', 'See this.', 'Later.']);
  voice.speak('Much later.', { queue: true });
  voice.speak('You are here.', { quiet: true, about: 'c/1' });
  synth.finish(); synth.finish();
  assert.deepEqual(synth.said.slice(3), ['You are here.']);
});
test('a phone that never says it has finished does not hold up the rest', () => {
  const { synth, voice, pass } = rig();
  voice.speak('One.'); voice.speak('Two.', { queue: true });
  synth.speaking = false; // over, with no word of it
  pass(300); assert.deepEqual(synth.said, ['One.'], 'it may not have started yet');
  pass(1500); assert.deepEqual(synth.said, ['One.', 'Two.']);
});
test('muted, nothing is said or kept; muting stops everything', () => {
  const { synth, voice } = rig();
  voice.speak('One.'); voice.speak('Two.', { queue: true });
  voice.setMuted(true);
  assert.ok(!voice.isSpeaking() && synth.cancelled === 2);
  voice.speak('Three.'); voice.setMuted(false);
  assert.deepEqual(synth.said, ['One.']);
});
test('whole: true is told to the end: nothing goes ahead of it, and dropping its place leaves it', () => {
  const { synth, voice } = rig();
  voice.speak('One. Two. Three.', { quiet: true, about: 'a/1', whole: true });
  voice.speak('Later.', { queue: true });
  voice.speak('See this.', { first: true, about: 'b/1' });
  assert.equal(voice.drop('a/1'), '');
  for (let i = 0; i < 5; i++) synth.finish();
  assert.deepEqual(synth.said, ['One.', 'Two.', 'Three.', 'See this.', 'Later.']);
});

test('keep: true is not lost when a telling takes the place of what is waiting', () => {
  const { synth, voice } = rig();
  voice.speak('Now.');
  voice.speak('Stop one.', { queue: true, keep: true });
  voice.speak('You are here.', { quiet: true, about: 'c/1' });
  synth.finish(); synth.finish();
  assert.deepEqual(synth.said, ['Now.', 'Stop one.', 'You are here.']);
});
