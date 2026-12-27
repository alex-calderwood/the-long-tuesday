import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';

const story = tinyStory();
const start = (mode = 'run', players) => S.begin(S.startSession(story, { mode, players }), story);
const play = (s, key, level = 'success') => S.finishEffort(S.chooseLead(s, key, 'place'), story, level);
const playOn = (s, key, level) => S.nextRound(play(s, key, level), story);

test('a session opens on the opening, then offers the first beat of up to three stories', () => {
  const s0 = S.startSession(story, { mode: 'run' });
  assert.equal(s0.phase, 'opening');
  const s = S.begin(s0, story);
  assert.equal(s.phase, 'choose');
  assert.equal(s.round, 1);
  assert.deepEqual(s.offer, ['one/1', 'two/1', 'three/1']);
});

test('beats come in order: a story offers its next beat only once the one before is done', () => {
  let s = start();
  assert.ok(!s.offer.includes('one/2'));
  s = playOn(s, 'one/1');
  assert.ok(s.offer.includes('one/2'));
  assert.ok(!s.offer.includes('one/1') && !s.offer.includes('one/3'));
});

test('a story you have started comes first in the offer, so it can be finished', () => {
  let s = start();
  s = playOn(s, 'three/1');
  assert.equal(s.offer[0], 'three/2');
});

test('a beat that waits "after" another is not offered until that one is done', () => {
  let s = start();
  s = playOn(s, 'two/1');
  assert.ok(!S.available(s, story).includes('two/2'));
  s = playOn(s, 'one/1');
  s = playOn(s, 'one/2');
  assert.ok(S.available(s, story).includes('two/2'));
});

test('finishing a beat gives its text at that level, with its people, and says when the story closes', () => {
  let s = start();
  s = play(s, 'one/1', 'slip');
  assert.equal(s.phase, 'found');
  assert.equal(s.last.text, 'scene one/1');
  assert.equal(s.last.storyName, 'One');
  assert.deepEqual(s.last.with, ['cat', 'ann']);
  assert.equal(s.last.closes, false);
  s = S.nextRound(s, story);
  s = playOn(s, 'one/2', 'fail');
  s = play(s, 'one/3', 'fail');
  assert.equal(s.last.closes, true);
  assert.deepEqual(S.closedStories(s, story), ['one']);
});

test('no dead end: a story can be played to its close at fail, slip or success', () => {
  for (const lv of ['fail', 'slip', 'success']) {
    let s = start();
    for (const k of ['one/1', 'one/2']) s = playOn(s, k, lv);
    s = play(s, 'one/3', lv);
    assert.deepEqual(S.closedStories(s, story), ['one'], lv);
  }
});

test('a callback is added when the beat it names was done before, and only then', () => {
  let s = start();
  for (const k of ['one/1', 'one/2', 'two/1']) s = playOn(s, k);
  s = play(s, 'two/2');
  assert.equal(s.last.text, 'scene two/2\n\nAnn remembers.');
  assert.equal(S.beatText(story, S.beatOf(story, 'two/2'), 'slip', new Set()), 'scene two/2');
});

test('the whole session can be played to the last beat of every story; then there is no next round', () => {
  let s = start();
  while (true) {
    const k = s.offer[0];
    s = play(s, k, 'slip');
    if (S.nothingLeft(s, story)) break;
    s = S.nextRound(s, story);
  }
  assert.equal(s.done.length, 9);
  assert.deepEqual(S.closedStories(s, story).sort(), ['one', 'three', 'two']);
  assert.throws(() => S.nextRound(s, story), /nothing left/);
});

test('you can only choose what is on offer, and change your mind before the effort', () => {
  const s = start();
  assert.throws(() => S.chooseLead(s, 'one/2', 'place'), /not on offer/);
  const back = S.chooseAgain(S.chooseLead(s, 'one/1', 'place'));
  assert.equal(back.phase, 'choose');
  assert.deepEqual(back.offer, s.offer);
});

test('the places you were shown set the offer, and only beats that are next can be', () => {
  const s = start();
  assert.deepEqual(S.setOffer(s, story, ['three/1', 'one/1']).offer, ['three/1', 'one/1']);
  assert.throws(() => S.setOffer(s, story, ['one/2']), /not next/);
});

test('every beat has a move for lifting, the same move each time', () => {
  for (const st of story.stories) for (const b of st.beats) {
    const m = S.moveFor(story, b.key);
    assert.ok(m && m.name);
    assert.equal(S.moveFor(story, b.key), m);
  }
  assert.notEqual(S.moveFor(story, 'one/1'), S.moveFor(story, 'one/2'));
});

test('lifting: players can be added mid-game, at most four', () => {
  let s = start('workout', ['A']);
  s = S.addPlayer(s, 'B');
  assert.deepEqual(s.players.map((p) => p.name), ['A', 'B']);
  s = S.addPlayer(S.addPlayer(s, ''), 'D');
  assert.throws(() => S.addPlayer(s, 'E'), /at most 4/);
});

test('you can end early, even before the first beat, and state is never changed in place', () => {
  const s = start();
  const frozen = JSON.stringify(s);
  const e = S.finishStory(s, story);
  assert.equal(e.phase, 'ended');
  assert.equal(e.ending.id, 'fallback');
  assert.equal(JSON.stringify(s), frozen);
});

test('lowerLevel', () => {
  assert.equal(S.lowerLevel('success', 'slip'), 'slip');
  assert.equal(S.lowerLevel('fail', 'success'), 'fail');
});

test('walking uses the same offer: the beats waiting at the places favor stories already started', () => {
  let s = start();
  for (const k of ['three/1', 'three/2']) s = playOn(s, k);
  assert.equal(S.offerFor(s, story)[0], 'three/3');
  assert.equal(S.offerFor(s, story).length, 3);
});

// ---- storylets: conditions, effects, loose storylets, the event log, old saves ----
import { tinyStory as tiny2 } from './05-a-tiny-story.fixture.js';
const withLoose = () => {
  const st = tiny2();
  const lb = (n, more) => ({ n, key: `loose/${n}`, with: ['cat'], livesAt: ['corner'], after: [], needs: [], sets: [], closes: false, glimpse: '', scene: `scene loose/${n}`, recap: `recap loose/${n}`, callbacks: [], ...more });
  st.stories.push({ id: 'loose', name: 'Loose', loose: true, icon: '', beats: [
    lb(1, { needs: ['round >= 2'], sets: ['cat-out'] }),
    lb(2, { needs: ['met ann', 'cat-out'] }),
    lb(3, { needs: ['one/1 at fail'] }),
    lb(4, { needs: ['visited water'] }),
  ] });
  return st;
};
const begin2 = (st) => S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
const play2 = (st, s, key, level = 'success', place) => S.finishEffort(S.chooseLead(s, key, 'place'), st, level, { place, now: 1000 });

test('conditions read the state: round, met, flags, levels, visited, minutes, closed, not', () => {
  const st = withLoose();
  let s = begin2(st);
  const ok = (c, extra = {}) => S.holds(c, { ...s, ...extra }, st, extra.now);
  assert.equal(ok('round >= 2'), false);
  s = play2(st, s, 'one/1', 'fail', 'water');
  assert.ok(ok('met ann') && ok('met cat') && !ok('met bob'));
  assert.ok(ok('one/1 at fail') && !ok('one/1 at success'));
  assert.ok(ok('visited water') && !ok('visited art'));
  assert.ok(ok('played one/1') && !ok('closed one'));
  assert.ok(ok('not cat-out') && !ok('cat-out'));
  assert.ok(ok('minutes >= 0') && !ok('minutes >= 5', { now: 60000 }) && ok('minutes >= 5', { now: 6 * 60000 }));
});

test('a loose storylet is offered when its conditions hold, plays once, and sets its flags', () => {
  const st = withLoose();
  let s = begin2(st);
  assert.ok(!S.available(s, st).includes('loose/1'));
  s = S.nextRound(play2(st, s, 'one/1', 'fail'), st);
  assert.ok(S.available(s, st).includes('loose/1'), 'round 2');
  assert.ok(S.available(s, st).includes('loose/3'), 'one/1 at fail');
  assert.ok(!S.available(s, st).includes('loose/2'), 'needs the cat-out flag');
  s = S.nextRound(play2(st, s, 'loose/1'), st);
  assert.deepEqual(s.flags, ['cat-out']);
  assert.ok(S.available(s, st).includes('loose/2'));
  assert.ok(!S.available(s, st).includes('loose/1'), 'plays once');
});

test('a storylet that fits now is offered ahead of new stories', () => {
  const st = withLoose();
  let s = begin2(st);
  s = S.nextRound(play2(st, s, 'one/1', 'fail'), st);
  const offer = S.offerFor(s, st);
  assert.equal(offer[0], 'one/2', 'the started story first');
  assert.ok(offer.slice(0, 2).some((k) => k.startsWith('loose/')), offer.join(' '));
});

test('a sequential beat can also need conditions, and sets flags', () => {
  const st = withLoose();
  st.stories[0].beats[1].needs = ['visited art'];
  st.stories[0].beats[0].sets = ['saw-one'];
  let s = begin2(st);
  s = S.nextRound(play2(st, s, 'one/1', 'success', 'water'), st);
  assert.ok(!S.available(s, st).includes('one/2'));
  assert.deepEqual(s.flags, ['saw-one']);
  s = S.nextRound(play2(st, s, 'three/1', 'success', 'art'), st);
  assert.ok(S.available(s, st).includes('one/2'));
});

test('callbacks can be any condition, not only a beat', () => {
  const st = withLoose();
  st.stories[0].beats[1].callbacks = [{ when: 'visited water', text: 'Wet.' }, { when: 'one/1', text: 'Again.' }];
  let s = begin2(st);
  s = S.nextRound(play2(st, s, 'one/1', 'success', 'water'), st);
  s = play2(st, s, 'one/2');
  assert.equal(s.last.text, 'scene one/2\n\nWet.\n\nAgain.');
});

test('every beat played goes in the event log, with its level, place, people and time', () => {
  const st = withLoose();
  let s = begin2(st);
  s = play2(st, s, 'one/1', 'slip', 'green');
  assert.deepEqual(s.log, [{ round: 1, at: 1000, kind: 'beat', key: 'one/1', level: 'slip', place: 'green', with: ['cat', 'ann'], sets: [] }]);
});

test('old saves restore: a 43b9974 save gains the new keys; a 46706d5 save keeps its mode, players and round', () => {
  const st = withLoose();
  let s = begin2(st);
  s = play2(st, s, 'one/1');
  const { flags, log, startedAt, ...old } = s; // 43b9974 had none of these
  const up = S.upgradeSave(JSON.parse(JSON.stringify(old)), st, 5000);
  assert.deepEqual(up.done, s.done);
  assert.deepEqual(up.flags, []);
  assert.equal(up.log.length, 1, 'the log is rebuilt from what was done');
  assert.equal(up.phase, 'found');
  const pairs = { mode: 'workout', phase: 'found', round: 4, players: [{ id: 'p1', name: 'A' }], nextPlayer: 2, found: [{ clue: 'goose', level: 'slip', round: 1 }], combined: [], offer: [], current: null, last: { kind: 'find', clue: 'goose' }, lastPair: null, ending: null };
  const up2 = S.upgradeSave(pairs, st, 5000);
  assert.equal(up2.mode, 'workout');
  assert.equal(up2.round, 4);
  assert.deepEqual(up2.players, pairs.players);
  assert.equal(up2.phase, 'choose');
  assert.deepEqual(up2.done, []);
  assert.equal(up2.offer.length, 3);
  const gone = { ...old, done: [...old.done, { key: 'nope/9', story: 'nope', n: 9, level: 'fail', round: 2 }] };
  assert.equal(S.upgradeSave(gone, st, 0).done.length, 1, 'beats that no longer exist are let go, the rest kept');
  assert.equal(S.upgradeSave(null, st, 0), null);
});

test('a goals-s1 save (pairs game plus goals) keeps its goals; goals met and dropped are conditions', () => {
  const st = withLoose();
  const goals = { current: 'g1', log: [{ id: 'g0', status: 'met', round: 1 }, { id: 'g2', status: 'dropped', round: 2, why: 'elsewhere' }] };
  const old = { mode: 'run', phase: 'choose', round: 3, players: [], nextPlayer: 1, found: [{ clue: 'moon', level: 'success', round: 1 }], combined: [], offer: ['moon'], current: null, last: null, ending: null, goals };
  const up = S.upgradeSave(old, st, 0);
  assert.deepEqual(up.goals, goals);
  assert.equal(up.round, 3);
  assert.ok(S.holds('goals met >= 1', up, st) && S.holds('goals dropped >= 1', up, st) && !S.holds('goals met >= 2', up, st));
});

test('"noticed <pattern>" is a condition, read off the event log', () => {
  const st = withLoose();
  let s = begin2(st);
  assert.equal(S.parseCondition('noticed always-water').type, 'noticed');
  s = S.nextRound(play2(st, s, 'one/1', 'success', 'water'), st);
  s = S.nextRound(play2(st, s, 'three/1', 'success', 'water'), st);
  assert.ok(S.holds('noticed water-twice', s, st) && !S.holds('noticed always-water', s, st));
});

test('after a storylet that waited on something the walk noticed, the next offer has none, unless too little else is left', () => {
  const st = withLoose();
  const plain = st.stories.at(-1).beats[0];
  const extra = (n, needs) => st.stories.at(-1).beats.push({ ...plain, n, key: `loose/${n}`, needs, after: [], sets: [] });
  extra(5, ['noticed water-twice']); extra(6, ['noticed water-twice']); extra(7, []); extra(8, []); extra(9, []);
  const water = (key) => ({ key, place: 'water', with: [], level: 'success' });
  const s = { ...S.begin(S.startSession(st, { mode: 'run', now: 0 }), st), log: [water('loose/7'), water('loose/8')] };
  assert.ok(S.offerFor(s, st, 0).includes('loose/5'));
  const after = { ...s, log: [...s.log, water('loose/5')], done: [{ key: 'loose/5', story: 'loose', n: 5, level: 'success' }] };
  assert.ok(!S.offerFor(after, st, 0).includes('loose/6'));
  const others = S.available(after, st, 0).filter((k) => k !== 'loose/6');
  assert.ok(S.offerFor({ ...after, gone: others.slice(1).flatMap((k) => [k, S.storyOf(st, k).loose ? k : k.split('/')[0]]) }, st, 0).includes('loose/6'));
});

test('salience: a storylet waiting on something the log noticed comes before a plain one; people just seen wait', () => {
  const st = withLoose();
  st.stories.at(-1).beats.push({ ...st.stories.at(-1).beats[0], n: 5, key: 'loose/5', needs: ['noticed water-twice'], sets: [] });
  let s = begin2(st);
  s = S.nextRound(play2(st, s, 'one/1', 'success', 'water'), st);
  s = S.nextRound(play2(st, s, 'three/1', 'success', 'water'), st);
  const offer = S.offerFor(s, st);
  assert.equal(offer[1], 'loose/5', offer.join(' '));
  assert.ok(S.salience(s, st, 'loose/5') > S.salience(s, st, 'loose/1'));
});

test('recency: a new story with someone from the last beat waits behind one with fresh faces', () => {
  const st = withLoose();
  let s = begin2(st);
  s = S.nextRound(play2(st, s, 'one/1'), st); // cat and ann
  assert.ok(S.salience(s, st, 'two/1') < S.salience(s, st, 'three/1'));
});

// Item 7: a story choice is made only by going to a place or by turning. Never by pressing a button.
test('a choice is made by arriving at a place, by turning, or (where nobody can move) by the engine\'s own ranking', () => {
  for (const via of ['place', 'turn', 'rank']) assert.equal(S.chooseLead(start(), 'one/1', via).current, 'one/1');
});

test('a choice made any other way is refused: by a button, or by saying nothing', () => {
  const s = start();
  for (const via of ['button', 'tap', 'click', '', undefined, null]) assert.throws(() => S.chooseLead(s, 'one/1', via), /going to a place or by turning/, String(via));
  assert.throws(() => S.chooseLead(s, 'one/1'), /going to a place or by turning/);
});

test('the ranked choice is the first beat of the offer, the one the engine puts forward', () => {
  const s = start();
  assert.equal(S.chooseLead(s, s.offer[0], 'rank').current, s.offer[0]);
});
