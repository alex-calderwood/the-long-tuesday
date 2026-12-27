import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goodVoices, voiceFor, voiceAfter, plainName, forSpeech } from './21-choose-the-voice.js';

const v = (name, lang = 'en-US', more = {}) => ({ name, lang, voiceURI: name, localService: true, ...more });
const names = (list) => list.map((x) => x.name);

test('the most natural voice reads, and never a joke voice, a robotic one or another language', () => {
  const mac = [v('Albert'), v('Bad News'), v('Eddy (English (US))'), v('Fred'), v('Samantha', 'en-US', { default: true }), v('Thomas', 'fr-FR'), v('Daniel', 'en-GB'), v('Ava (Premium)'), v('Evan (Enhanced)')];
  assert.deepEqual(names(goodVoices(mac)), ['Ava (Premium)', 'Evan (Enhanced)', 'Samantha', 'Daniel']);
  assert.equal(voiceFor([v('Ava', 'en-US', { voiceURI: 'com.apple.voice.compact.en-US.Ava' }), v('Zoe', 'en-US', { voiceURI: 'com.apple.voice.premium.en-US.Zoe' })]).name, 'Zoe', 'some browsers only say it in the address');
  assert.equal(voiceFor([v('Samantha'), v('Karen', 'en_AU')], null, 'en-AU').name, 'Karen', 'the accent of the player first');
});
test('a voice that sends the words to a server is not used', () => {
  assert.equal(voiceFor([v('Google US English', 'en-US', { localService: false }), v('Samantha')]).name, 'Samantha');
  assert.equal(voiceFor([v('Google US English', 'en-US', { localService: false })]), null);
  assert.equal(voiceFor([]), null);
});
test('the one the player picked is kept while it is there, and the next one follows it around', () => {
  const list = [v('Samantha'), v('Daniel', 'en-GB'), v('Karen', 'en-AU')];
  assert.equal(voiceFor(list, 'Daniel').name, 'Daniel');
  assert.equal(voiceFor(list, 'Gone').name, 'Samantha');
  let at = null; const heard = [];
  for (let i = 0; i < 3; i++) { at = voiceAfter(list, at).voiceURI; heard.push(at); }
  assert.deepEqual([...heard].sort(), ['Daniel', 'Karen', 'Samantha']); assert.equal(heard[2], 'Samantha');
  assert.equal(voiceAfter([], null), null);
});
test('one name for each voice, without the maker or the country', () => {
  assert.deepEqual([v('Samantha (English (US))'), v('Microsoft Aria Online (Natural) - English'), v('Ava (Premium)')].map(plainName), ['Samantha', 'Aria Online', 'Ava']);
  assert.equal(goodVoices([v('Samantha (English (US))'), v('Samantha')]).length, 1);
});
test('signs are said as words', () => {
  assert.equal(forSpeech('At the corner of Elm Street & Pine Street. In 300 ft, turn left.'), 'At the corner of Elm Street and Pine Street. In 300 feet, turn left.');
  assert.equal(forSpeech('90 m, 1.2 km, 0.4 mi, 1.0 mi'), '90 meters, 1.2 kilometers, 0.4 miles, 1 mile');
});
