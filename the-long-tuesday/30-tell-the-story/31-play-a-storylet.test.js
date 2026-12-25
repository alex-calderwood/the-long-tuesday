import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';
import { arcStates } from './77-open-the-arcs.js';

const story = tinyHub();
const begin = () => S.begin(S.startSession(story, { mode: 'run', now: 0 }), story);
const at = (key) => ({ place: S.beatOf(story, key).livesAt[0], where: `Place of ${key}`, now: 60000 });
const play = (s, key, level = 'success') => S.finishEffort(S.chooseLead({ ...s, offer: [key] }, key, 'place'), story, level, at(key));
const playOn = (s, ...keys) => keys.reduce((x, k) => { const f = play(x, k); return S.nothingLeft(f, story) ? f : S.nextRound(f, story); }, s);

test('a storylet in the new format tells its scene whatever the pace, plus the paragraphs whose condition holds', () => {
  const s = play(begin(), 'hub/1', 'slip');
  assert.equal(s.last.text, S.beatOf(story, 'hub/1').scene);
  let t = playOn(begin(), 'hub/1', 'hub/2');
  const slow = play(t, 'hub/3', 'fail');
  assert.match(slow.last.text, /^Scene hub 3\..*\n\nYou came slowly\.\n\nThe can is still warm\.$/s);
  t = playOn(t, 'left/1', 'left/2');
  assert.match(play(t, 'hub/3').last.text, /who waves\.\n\nBob waves\.$/, 'the can is gone, and the left arc is closed');
});

test('an arc that a storylet opens cannot start before; opening two arcs puts both on offer beside the arc under way', () => {
  let s = begin();
  assert.deepEqual(S.available(s, story), ['hub/1'], 'only the hub can start');
  s = playOn(s, 'hub/1');
  assert.ok(!S.available(s, story).includes('left/1'));
  assert.equal(S.holds('opened left', s, story), false);
  s = playOn(s, 'hub/2');
  assert.deepEqual(s.offer, ['hub/3', 'left/1', 'right/1']);
  assert.equal(S.holds('opened left', s, story), true);
  assert.equal(S.holds('opened hub', s, story), true, 'an arc that nothing opens is open from the start');
});

test('the state of every arc: not open, open, in progress, finished, who opened it and what comes next', () => {
  const brief = (s) => arcStates(s, story).map((a) => [a.id, a.state, a.openedBy, a.next]);
  let s = begin();
  assert.deepEqual(brief(s), [['hub', 'open', null, ['hub/1']], ['left', 'not open', null, ['left/1']], ['right', 'not open', null, ['right/1']]]);
  s = playOn(s, 'hub/1', 'hub/2', 'left/1');
  assert.deepEqual(brief(s), [['hub', 'in progress', null, ['hub/3']], ['left', 'in progress', 'hub/2', ['left/2']], ['right', 'open', 'hub/2', ['right/1']]]);
  s = playOn(s, 'left/2');
  assert.deepEqual(brief(s)[1], ['left', 'finished', 'hub/2', []]);
  assert.deepEqual(arcStates(s, story)[1].openers, ['hub/2']);
});

test('a name is learned and a thing is given or taken only on arrival', () => {
  let s = playOn(begin(), 'hub/1');
  assert.deepEqual([s.named, s.carrying], [[], []]);
  assert.equal(S.holds('named ann', s, story), false);
  s = playOn(s, 'hub/2');
  assert.deepEqual([s.named, s.carrying], [['ann'], ['can']]);
  assert.ok(S.holds('named ann', s, story) && S.holds('carrying can', s, story));
  s = playOn(s, 'left/1');
  assert.deepEqual([s.named, s.carrying], [['ann', 'bob'], []]);
});

test('a storylet that takes a thing waits until you carry it', () => {
  const st = tinyHub();
  st.stories[0].beats[1].gives = [];
  let s = S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
  for (const k of ['hub/1', 'hub/2']) s = S.nextRound(S.finishEffort(S.chooseLead({ ...s, offer: [k] }, k, 'place'), st, 'success'), st);
  assert.ok(!S.available(s, st).includes('left/1') && S.available(s, st).includes('right/1'));
});

test('everything told is kept in order, with its place and time', () => {
  const s = play(begin(), 'hub/1');
  assert.deepEqual(s.told, [{ at: 60000, kind: 'scene', key: 'hub/1', place: 'transit', where: 'Place of hub/1', with: ['ann', 'cat'], text: s.last.text }]);
});

test('an old beat uses names freely, so its people are named once it has been told', () => {
  const st = tinyStory();
  st.stories[0].beats[0].levels.success = 'Ann is here.';
  let s = S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
  s = S.finishEffort(S.chooseLead(s, 'one/1', 'place'), st, 'success', { now: 1 });
  assert.deepEqual(s.named, ['ann'], 'the cat was in it, but was not named');
});

test('"passed food" holds once a place of that kind was run past without stopping', () => {
  const s = { ...begin(), walk: { events: [{ kind: 'passed', place: 'food', name: 'Deli' }], path: [] } };
  assert.ok(S.holds('passed food', s, story) && !S.holds('passed green', s, story));
});

test('the offer can leave out storylets that already wait somewhere', () => {
  const s = playOn(begin(), 'hub/1', 'hub/2');
  assert.deepEqual(S.offerFor(s, story, 0, { skip: ['hub/3'] }), ['left/1', 'right/1']);
});

// ---- saves ----
test('a save from the live build (7b85f6e) loads: names, things, what was told and the open arcs are worked out from what was done', () => {
  const s = playOn(begin(), 'hub/1', 'hub/2');
  const { named, carrying, told, places, walk, ...live } = JSON.parse(JSON.stringify(s));
  assert.ok(named && carrying && told && places && walk);
  const up = S.upgradeSave(live, story, 5000);
  assert.deepEqual([up.named, up.carrying], [['ann'], ['can']]);
  assert.deepEqual(up.told.map((t) => [t.key, t.place]), [['hub/1', 'transit'], ['hub/2', 'food']]);
  assert.match(up.told[1].text, /^"Ann," says a voice/);
  assert.deepEqual([up.places, up.walk], [[], { events: [], path: [], still: null }]);
  assert.deepEqual(up.offer, s.offer);
  const on = play(up, 'left/1');
  assert.deepEqual(on.carrying, []);
});
test('a save from this build comes back as it was', () => {
  const s = playOn(begin(), 'hub/1', 'hub/2', 'left/1');
  assert.deepEqual(S.upgradeSave(JSON.parse(JSON.stringify(s)), story, 0), JSON.parse(JSON.stringify(s)));
});
