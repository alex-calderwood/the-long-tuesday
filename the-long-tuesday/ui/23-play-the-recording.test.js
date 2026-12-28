import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRecordings } from './23-play-the-recording.js';
import { makeVoice } from './20-speak-aloud.js';
import { nameOf } from './22-find-the-recording.js';

const soon = () => new Promise((r) => setTimeout(r, 5));
// lines: { text: which reader }. gone: texts whose file does not come.
async function rig(lines, { gone = [], refuses = false } = {}) {
  const heard = [], asked = [];
  let el = null;
  class Sound { constructor() { el = this; this.paused = true; } play() { if (refuses) return Promise.reject(new Error('no tap yet')); this.paused = false; if (!this.src.startsWith('data:')) heard.push(this.src); return Promise.resolve(); } pause() { this.paused = true; } }
  const headers = (type) => ({ get: () => type });
  const fetchFn = async (url) => {
    if (url.endsWith('lines.json')) return { ok: true, json: async () => ({ lines: Object.fromEntries(Object.entries(lines).map(([t, n]) => [nameOf(t), n])) }) };
    asked.push(url);
    if (gone.some((t) => url.includes(nameOf(t)))) return { ok: true, headers: headers('text/html') };
    return { ok: true, headers: headers('audio/mp4'), blob: async () => url };
  };
  const recordings = makeRecordings({ Sound, fetchFn, urlOf: (b) => b, letGo: () => {} });
  await recordings.load();
  const synth = { said: [], speaking: false, speak(u) { this.said.push(u.text); this.now = u; this.speaking = true; }, cancel() { this.speaking = false; }, finish() { const u = this.now; this.speaking = false; u.onend(); } };
  let time = 0;
  const voice = makeVoice(synth, { Utterance: class { constructor(t) { this.text = t; } }, now: () => time, recordings });
  return { heard, asked, recordings, synth, voice, end: () => el.onended(), el: () => el, pass: (ms) => { time += ms; voice.tick(); } };
}
const file = (who, text) => `./narration/${who}/${nameOf(text)}.m4a`;

test('each passage is read by whoever reads its arc, and the device says the rest, in order', async () => {
  const r = await rig({ 'A dog waits.': 0, 'It is raining.': 1 });
  r.voice.speak('On Elm Street. A dog waits. Turn left.', { about: 'a/1' }); r.voice.speak('It is raining.', { queue: true });
  assert.deepEqual(r.synth.said, ['On Elm Street.']);
  r.synth.finish(); await soon();
  assert.deepEqual(r.heard, [file('michael', 'A dog waits.')]);
  assert.deepEqual(r.synth.said, ['On Elm Street.'], 'the device waits for the recording to end');
  r.end(); assert.equal(r.synth.said.at(-1), 'Turn left.');
  r.synth.finish(); await soon();
  assert.equal(r.heard.at(-1), file('fable', 'It is raining.'));
  r.end(); assert.ok(!r.voice.isSpeaking());
});
test('the device can be picked to read everything', async () => {
  const r = await rig({ 'A dog waits.': 0 });
  r.recordings.pick('device'); r.voice.speak('A dog waits.');
  assert.deepEqual([r.heard, r.synth.said], [[], ['A dog waits.']]);
});
test('a recording that does not come, or that the browser will not play, is read by the device', async () => {
  for (const how of [{ gone: ['A dog waits.'] }, { refuses: true }]) {
    const r = await rig({ 'A dog waits.': 0, 'It is raining.': 0 }, how);
    r.voice.speak('A dog waits.'); await soon();
    assert.deepEqual([r.heard, r.synth.said], [[], ['A dog waits.']]);
    r.synth.finish(); assert.ok(!r.voice.isSpeaking());
  }
});
test('stopping, or passing the place, while a recording is still on its way plays nothing', async () => {
  const r = await rig({ 'A dog waits.': 0, 'It barks.': 0 });
  r.voice.speak('A dog waits.'); r.voice.stop(); await soon();
  assert.deepEqual([r.heard, r.synth.said, r.voice.isSpeaking()], [[], [], false]);
  r.voice.speak('A dog waits. It barks.', { about: 'a/1' }); await soon();
  assert.equal(r.voice.drop('a/1'), 'It barks.');
  r.end(); assert.ok(!r.voice.isSpeaking());
});
test('a recording paused from outside, by a phone call, does not hold up what comes after it', async () => {
  const r = await rig({ 'A dog waits.': 0 });
  r.voice.speak('A dog waits.'); r.voice.speak('Turn left.', { queue: true }); await soon();
  r.pass(2000); assert.deepEqual(r.synth.said, [], 'still playing');
  r.el().paused = true; r.pass(100);
  assert.deepEqual(r.synth.said, ['Turn left.']);
});
test('without the folder the device reads everything, as before', async () => {
  const r = await rig({});
  assert.ok(!r.recordings.any());
  r.voice.speak('A dog waits.\n\nIt barks.');
  assert.deepEqual(r.synth.said, ['A dog waits.']);
});
