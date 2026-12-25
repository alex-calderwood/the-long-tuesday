import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setGoal, resolveGoal, dropGoal, listGoals, goalsOf, currentGoal } from './80-keep-the-goals.js';

const story = { goals: [
  { id: 'g-green', kind: 'green', short: 'the grass', line: 'Grass line.' },
  { id: 'g-door', thing: 'door', short: 'the door', line: 'Door line.' },
  { id: 'g-corner', kind: 'corner', short: 'the corner', line: 'Corner line.' },
] };
const opts = [{ thing: 'door', kind: 'water' }, { thing: 'moon', kind: 'green' }, { thing: 'key', kind: 'corner' }];
const base = { round: 1, found: [], combined: [] };

test('a goal is set at the start of a walk and points at one of the ways offered', () => {
  const s = setGoal(base, story, opts);
  assert.ok(currentGoal(s, story));
  assert.ok(opts.some((o) => (currentGoal(s, story).thing ? o.thing === currentGoal(s, story).thing : o.kind === currentGoal(s, story).kind)));
});
test('no goal fits means no goal, not an invented one', () => {
  const s = setGoal(base, story, [{ thing: 'moon', kind: 'faith' }]);
  assert.equal(goalsOf(s).current, null);
});
test('reaching what the goal points at is met; ending up elsewhere is dropped', () => {
  let s = setGoal(base, { goals: [story.goals[1]] }, opts);
  const met = resolveGoal(s, story, opts[0]);
  assert.deepEqual(goalsOf(met).log, [{ id: 'g-door', status: 'met', round: 1 }]);
  const dropped = resolveGoal(s, story, opts[1]);
  assert.equal(goalsOf(dropped).log[0].status, 'dropped');
  assert.equal(goalsOf(dropped).current, null);
});
test('a goal pointing at a kind is met by any place of that kind', () => {
  const s = setGoal(base, { goals: [story.goals[0]] }, opts);
  assert.equal(goalsOf(resolveGoal(s, story, { thing: 'x', kind: 'green' })).log[0].status, 'met');
});
test('goals differ leg to leg: used ones wait while others fit', () => {
  let s = setGoal(base, story, opts);
  const first = goalsOf(s).current;
  s = resolveGoal(s, story, opts[2]);
  s = setGoal({ ...s, round: 2 }, story, opts);
  assert.notEqual(goalsOf(s).current, first);
});
test('the current goal is kept through a reload unless fresh is asked for', () => {
  const s = setGoal(base, story, opts);
  assert.equal(goalsOf(setGoal(s, story, opts)).current, goalsOf(s).current);
});
test('ending the story with a goal pending drops it, and the list counts', () => {
  let s = setGoal(base, story, opts);
  const id = goalsOf(s).current;
  s = dropGoal(s, story);
  const l = listGoals(s, story);
  assert.equal(l.dropped, 1); assert.equal(l.met, 0); assert.equal(l.log[0].id, id); assert.equal(l.current, null);
});
test('a session saved before goals existed reads as empty and carries on', () => {
  const old = { mode: 'run', phase: 'choose', round: 3, players: [], nextPlayer: 1, found: [{ clue: 'door', level: 'success', round: 1 }], combined: [], offer: ['door'], current: null, last: null, lastPair: null, ending: null };
  assert.deepEqual(goalsOf(old), { current: null, log: [], timer: null, promises: null, payoff: null });
  assert.equal(listGoals(old, story).met, 0);
  const s = setGoal(old, story, opts);
  assert.equal(s.round, 3); assert.equal(s.found.length, 1);
});

import { resolveGoal as resolve, secondsAllowed, secondsLeft } from './80-keep-the-goals.js';
const legStory = { goals: [
  { id: 't1', leg: 'timed', kind: 'corner', short: 'the friend', line: 'A friend waits.', promise: 'The friend, by the corner', success: 'Still hot.', miss: 'No longer waiting.' },
  { id: 'c1', leg: 'choice', kind: 'green', short: 'the bench', line: 'Three ways.', promise: 'Sit a minute', payoff: 'The bench.' },
  { id: 'c2', leg: 'choice', kind: 'water', short: 'the water', line: 'Three ways.', promise: 'Hear the water', payoff: 'The water.' },
] };
const ways = [{ thing: 'a', kind: 'corner', dist: 400 }, { thing: 'b', kind: 'green', dist: 300 }, { thing: 'c', kind: 'water', dist: 200 }];
const only = (id) => ({ goals: legStory.goals.filter((g) => g.id === id || (id === 'c' && g.leg === 'choice')) });

test('timed: the time is set from the distance, counts down, and in time gives the success payoff', () => {
  const s = setGoal(base, only('t1'), ways, { pace: 2, now: 1000 });
  assert.equal(goalsOf(s).timer.secs, secondsAllowed(400, 2));
  assert.equal(secondsLeft(s, 1000 + 100000), goalsOf(s).timer.secs - 100);
  const r = resolve(s, legStory, ways[0], { now: 1000 + 60000 });
  assert.equal(goalsOf(r).log[0].status, 'met'); assert.equal(goalsOf(r).payoff, 'Still hot.'); assert.equal(goalsOf(r).timer, null);
});
test('timed: a walk with an arrive-by time gets a timed leg only if its clock ends before then', () => {
  const secs = secondsAllowed(400, 2);
  const fits = setGoal(base, only('t1'), ways, { pace: 2, now: 0, latest: secs * 1000 });
  assert.equal(goalsOf(fits).current, 't1');
  const no = setGoal(base, only('t1'), ways, { pace: 2, now: 0, latest: secs * 1000 - 1 });
  assert.equal(goalsOf(no).current, null);
  assert.equal(goalsOf(no).timer, null);
});
test('timed: a timed leg kept across a reload is let go if its clock now ends after the arrive-by limit', () => {
  const secs = secondsAllowed(400, 2);
  const s = setGoal(base, only('t1'), ways, { pace: 2, now: 0 });
  assert.equal(goalsOf(setGoal(s, only('t1'), ways, { pace: 2, now: 1000, latest: secs * 1000 })).current, 't1');
  const later = setGoal(s, only('t1'), ways, { pace: 2, now: 1000, latest: secs * 1000 - 1 });
  assert.equal(goalsOf(later).timer, null);
});
test('timed: late still reaches the place, with its own payoff, and counts as dropped (late)', () => {
  const s = setGoal(base, only('t1'), ways, { pace: 2, now: 0 });
  const r = resolve(s, legStory, ways[0], { now: 99999999 });
  assert.deepEqual(goalsOf(r).log[0], { id: 't1', status: 'dropped', round: 1, why: 'late' });
  assert.equal(goalsOf(r).payoff, 'No longer waiting.');
});
test('timed: going somewhere else is dropped with no payoff', () => {
  const s = setGoal(base, only('t1'), ways, { now: 0 });
  const r = resolve(s, legStory, ways[1], { now: 1 });
  assert.equal(goalsOf(r).log[0].why, 'elsewhere'); assert.equal(goalsOf(r).payoff, null);
});
test('choice: each direction carries its promise, and arriving plays exactly that promise', () => {
  const s = setGoal(base, only('c'), ways, {});
  const l = listGoals(s, legStory);
  assert.deepEqual(l.promises, { b: 'Sit a minute', c: 'Hear the water' });
  const r = resolve(s, legStory, ways[2], {});
  assert.equal(goalsOf(r).payoff, 'The water.'); assert.equal(goalsOf(r).log[0].id, 'c2'); assert.equal(goalsOf(r).log[0].status, 'met');
  assert.equal(goalsOf(resolve(s, legStory, ways[1], {})).payoff, 'The bench.');
});
test('choice: arriving at a direction with no promise is dropped', () => {
  const s = setGoal(base, only('c'), ways, {});
  const r = resolve(s, legStory, ways[0], {});
  assert.equal(goalsOf(r).log[0].status, 'dropped'); assert.equal(goalsOf(r).payoff, null);
});
test('the kind of leg rotates when all three are available', () => {
  const all = { goals: [...legStory.goals, { id: 'p1', kind: 'corner', short: 'x', line: 'x' }] };
  const kinds = [1, 2, 3].map((round) => listGoals(setGoal({ ...base, round }, all, ways, { now: 0 }), all).current.leg);
  assert.equal(new Set(kinds).size, 3);
});
test('timer and promises survive a reload (kept in the saved session)', () => {
  const s = setGoal(base, only('c'), ways, {});
  const again = setGoal(JSON.parse(JSON.stringify(s)), only('c'), ways, {});
  assert.deepEqual(goalsOf(again).promises, goalsOf(s).promises);
  const t = setGoal(base, only('t1'), ways, { now: 5 });
  assert.deepEqual(goalsOf(setGoal(JSON.parse(JSON.stringify(t)), only('t1'), ways, { now: 99999 })).timer, goalsOf(t).timer);
});

// ---- a goal's own sentences, and what it needs ----
import { outcomeSentence } from './80-keep-the-goals.js';
import { tinyHub } from './05-a-tiny-hub.fixture.js';

test('afterwards the player reads the goal\'s own sentence, exactly as written, or nothing', () => {
  const story = { goals: [{ id: 'a', reached: 'You did.', missed: 'You did not.', late: 'You were late.' }, { id: 'b', short: 'the grass' }] };
  assert.equal(outcomeSentence(story, { id: 'a', status: 'met' }), 'You did.');
  assert.equal(outcomeSentence(story, { id: 'a', status: 'dropped', why: 'elsewhere' }), 'You did not.');
  assert.equal(outcomeSentence(story, { id: 'a', status: 'dropped', why: 'late' }), 'You were late.');
  assert.equal(outcomeSentence(story, { id: 'a', status: 'dropped', why: 'ended' }), 'You did not.');
  for (const x of [{ status: 'met' }, { status: 'dropped', why: 'late' }, { status: 'dropped', why: 'ended' }]) assert.equal(outcomeSentence(story, { id: 'b', ...x }), '');
  assert.equal(outcomeSentence(story, { id: 'gone', status: 'met' }), '');
});
test('a goal with "needs" is only set while they hold', () => {
  const story = { ...tinyHub(), goals: [{ id: 'post', kind: 'corner', short: 's', line: 'Post it.', needs: ['carrying can'] }] };
  const ways = [{ thing: 'left/1', kind: 'corner', dist: 200 }];
  const s = { round: 1, done: [], carrying: [] };
  assert.equal(goalsOf(setGoal(s, story, ways)).current, null);
  const carrying = setGoal({ ...s, carrying: ['can'] }, story, ways);
  assert.equal(goalsOf(carrying).current, 'post');
  assert.equal(goalsOf(setGoal({ ...carrying, carrying: [] }, story, ways)).current, null, 'nor kept once they do not');
});
