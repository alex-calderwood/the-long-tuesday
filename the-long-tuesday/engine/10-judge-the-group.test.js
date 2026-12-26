import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupLevel, allReported, planTurns, GROUP_RULE } from './10-judge-the-group.js';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import { startSession, addPlayer } from './30-play-the-session.js';

test('the group level is the most common report', () => {
  assert.equal(groupLevel(['success', 'success', 'slip']), 'success');
  assert.equal(groupLevel(['fail', 'slip', 'slip']), 'slip');
  assert.equal(groupLevel(['fail']), 'fail');
});

test('ties go to the lower level', () => {
  assert.equal(groupLevel(['success', 'slip']), 'slip');
  assert.equal(groupLevel(['slip', 'fail']), 'fail');
  assert.equal(groupLevel(['success', 'fail']), 'fail');
  assert.equal(groupLevel(['success', 'slip', 'fail']), 'fail');
  assert.equal(groupLevel(['success', 'success', 'slip', 'slip']), 'slip');
});

test('no reports, or a report that is not a level, is an error', () => {
  assert.throws(() => groupLevel([]));
  assert.throws(() => groupLevel(['great']));
});

test('the rule is written in words for the writers', () => {
  assert.match(GROUP_RULE, /most common/);
  assert.match(GROUP_RULE, /lower/);
});

test('a player added mid-game must also report before the round can finish', () => {
  let s = startSession(tinyStory(), { mode: 'workout', players: ['Ana', 'Ben'] });
  const [ana, ben] = s.players;
  const reports = { [ana.id]: 'success', [ben.id]: 'slip' };
  assert.equal(allReported(s.players, reports), true);
  s = addPlayer(s, 'Cass');
  assert.equal(s.players.length, 3);
  assert.equal(allReported(s.players, reports), false);
  const cass = s.players[2];
  assert.equal(allReported(s.players, { ...reports, [cass.id]: 'success' }), true);
  assert.equal(groupLevel(Object.values({ ...reports, [cass.id]: 'success' })), 'success');
});

test('player ids stay unique even if names repeat, and at most 4 players', () => {
  let s = startSession(tinyStory(), { mode: 'workout', players: ['Ana'] });
  s = addPlayer(s, 'Ana');
  s = addPlayer(s, 'Ana');
  assert.equal(new Set(s.players.map((p) => p.id)).size, 3);
  s = addPlayer(s, 'Dee');
  assert.throws(() => addPlayer(s, 'Eve'), /4/);
});

test('with two shared dumbbells, 2 players hold at once and 3 take turns', () => {
  assert.deepEqual(planTurns(['p1', 'p2'], 2), [{ holders: ['p1', 'p2'], mirrors: [] }]);
  assert.deepEqual(planTurns(['p1', 'p2', 'p3'], 2), [
    { holders: ['p1', 'p2'], mirrors: ['p3'] },
    { holders: ['p3'], mirrors: ['p1', 'p2'] },
  ]);
  assert.equal(planTurns(['p1', 'p2', 'p3', 'p4'], 2).length, 2);
  assert.equal(planTurns(['p1'], 2).length, 1);
  assert.equal(planTurns(['p1', 'p2', 'p3'], 99).length, 1);
});
