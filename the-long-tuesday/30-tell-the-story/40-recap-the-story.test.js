import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';
import { recap, SPOKEN_LINES } from './40-recap-the-story.js';

const story = tinyStory();

test('with nothing done, the recap is the empty line', () => {
  const r = recap(S.begin(S.startSession(story, { mode: 'run' }), story), story);
  assert.deepEqual(r.lines, []);
  assert.equal(r.spoken, 'Nothing yet.');
});

test('the recap is the recap line of each beat, in the order played, and the spoken one is capped', () => {
  let s = S.begin(S.startSession(story, { mode: 'run' }), story);
  const order = ['one/1', 'three/1', 'one/2', 'three/2', 'one/3', 'three/3', 'two/1', 'two/2'];
  for (const k of order) s = S.nextRound(S.finishEffort(S.chooseLead(s, k, 'place'), story, 'slip'), story);
  const r = recap(s, story);
  assert.deepEqual(r.lines, order.map((k) => `recap ${k}`));
  assert.equal(r.spoken.split('\n').length, SPOKEN_LINES + 1);
});
