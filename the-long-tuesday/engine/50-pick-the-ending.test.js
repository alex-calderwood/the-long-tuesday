import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';
import { pickEnding, ENDING_RULE } from './50-pick-the-ending.js';

const story = tinyStory();
const run = (keys, level = 'success') => {
  let s = S.begin(S.startSession(story, { mode: 'run' }), story);
  for (const k of keys) s = S.nextRound(S.finishEffort(S.chooseLead(s, k, 'place'), story, level), story);
  return s;
};

test('nothing closed: the fallback', () => assert.equal(pickEnding(run(['one/1']), story).id, 'fallback'));
test('one story closed: the ending that needs one', () => assert.equal(pickEnding(run(['one/1', 'one/2', 'one/3'], 'fail'), story).id, 'one-closed'));
test('two closed, done well: the great ending; done badly: not', () => {
  const keys = ['one/1', 'one/2', 'one/3', 'three/1', 'three/2', 'three/3'];
  assert.equal(pickEnding(run(keys), story).id, 'great');
  assert.equal(pickEnding(run(keys, 'fail'), story).id, 'one-closed');
});
test('an ending that names a story wins first when that story closed', () => {
  assert.equal(pickEnding(run(['one/1', 'one/2', 'two/1', 'two/2', 'two/3'], 'fail'), story).id, 'two-closed');
});
test('the rule is written in words for the writers', () => assert.match(ENDING_RULE, /first ending/));
