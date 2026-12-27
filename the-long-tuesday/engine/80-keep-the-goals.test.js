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
  assert.deepEqual(goalsOf(old), { current: null, log: [] });
  assert.equal(listGoals(old, story).met, 0);
  const s = setGoal(old, story, opts);
  assert.equal(s.round, 3); assert.equal(s.found.length, 1);
});

test('a save from when goals had a time limit loads without it', () => {
  assert.deepEqual(goalsOf({ goals: { current: 'g-door', log: [], timer: { start: 0, secs: 60 }, promises: null, payoff: null } }), { current: 'g-door', log: [] });
});

// ---- a goal's own sentences, and what it needs ----
import { outcomeSentence } from './80-keep-the-goals.js';
import { tinyHub } from './05-a-tiny-hub.fixture.js';

test('afterwards the player reads the goal\'s own sentence, exactly as written, or nothing', () => {
  const story = { goals: [{ id: 'a', reached: 'You did.', missed: 'You did not.' }, { id: 'b', short: 'the grass' }] };
  assert.equal(outcomeSentence(story, { id: 'a', status: 'met' }), 'You did.');
  assert.equal(outcomeSentence(story, { id: 'a', status: 'dropped', why: 'elsewhere' }), 'You did not.');
  assert.equal(outcomeSentence(story, { id: 'a', status: 'dropped', why: 'ended' }), 'You did not.');
  for (const x of [{ status: 'met' }, { status: 'dropped', why: 'ended' }]) assert.equal(outcomeSentence(story, { id: 'b', ...x }), '');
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
