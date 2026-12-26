import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import { explainStorylet, explainStory } from './85-explain-a-storylet.js';

const story = tinyHub();
const begin = (st = story) => S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
const playOn = (s, st, ...keys) => keys.reduce((x, k) => S.nextRound(S.finishEffort(S.chooseLead({ ...x, offer: [k] }, k, 'place'), st, 'success', { place: 'food', now: 1 }), st), s);
const brief = (x) => x.conditions.map((c) => [c.text, c.holds, c.trigger]);

test('waiting: each condition, whether it holds, and whether the player makes it happen with their body', () => {
  const x = explainStorylet(begin(), story, 'left/1');
  assert.equal(x.state, 'waiting');
  assert.deepEqual(brief(x), [['lives_at: corner', false, true], ['opened left', false, false], ['carrying can', false, false]]);
  assert.ok(x.conditions.every((c) => c.says && !/undefined/.test(c.says)));
});
test('could match now, active, past', () => {
  let s = playOn(begin(), story, 'hub/1', 'hub/2');
  assert.equal(explainStorylet(s, story, 'left/1').state, 'active', 'it is one of the ways');
  assert.equal(explainStorylet({ ...s, offer: ['hub/3'] }, story, 'left/1').state, 'could match now');
  assert.deepEqual(brief(explainStorylet({ ...s, offer: [] }, story, 'left/1')), [['lives_at: corner', false, true], ['opened left', true, false], ['carrying can', true, false]]);
  assert.equal(explainStorylet(s, story, 'hub/1').state, 'past');
  const found = S.finishEffort(S.chooseLead(s, 'left/1', 'place'), story, 'success', { place: 'corner', now: 1 });
  assert.equal(explainStorylet(found, story, 'left/1').state, 'active', 'its scene is being told');
  assert.equal(explainStorylet(found, story, 'left/1').conditions[0].holds, true, 'you are there');
});
test('the storylet before it in the arc is a condition, and so are after and needs', () => {
  const st = tinyHub();
  Object.assign(st.stories[0].beats[1], { after: ['right/1'], needs: ['passed green', 'visited water', 'noticed stood-still', 'not passed food', 'round >= 2', 'named ann', 'noticed dropped-three'] });
  const x = explainStorylet(begin(st), st, 'hub/2');
  assert.deepEqual(brief(x), [
    ['lives_at: food', false, true], ['played hub/1', false, false], ['played right/1', false, false],
    ['passed green', false, true], ['visited water', false, true], ['noticed stood-still', false, true], ['not passed food', true, false],
    ['round >= 2', false, false], ['named ann', false, false], ['noticed dropped-three', false, false]]);
});
test('the whole story explained at once: every storylet, in order', () => {
  assert.deepEqual(explainStory(begin(), story).map((x) => [x.key, x.state]), [['hub/1', 'active'], ['hub/2', 'waiting'], ['hub/3', 'waiting'], ['left/1', 'waiting'], ['left/2', 'waiting'], ['right/1', 'waiting'], ['right/2', 'waiting']]);
});
