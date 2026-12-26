// Failing anything never ends the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RiTa } from '../language/rita.js';
import { useRita } from '../engine/44-choose-the-words.js';
import { fileURLToPath } from 'node:url';
import { readStory } from '../check/10-read-the-writing.js';
import { startSession, begin, chooseLead, finishEffort, nextRound, nothingLeft, upgradeSave, carryOn } from './30-play-the-session.js';
import { setGoal, resolveGoal, listGoals, goalsOf } from './80-keep-the-goals.js';

useRita(RiTa);
const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));

test('a whole session with every leg at the lowest level goes on until there is nothing left to play', () => {
  let s = begin(startSession(story, { mode: 'run', now: 0 }), story);
  let rounds = 0;
  for (;;) {
    assert.ok(s.offer.length > 0, `round ${s.round} offers something`);
    s = finishEffort(chooseLead(s, s.offer[0], 'place'), story, 'fail', { now: 1 });
    assert.equal(s.phase, 'found');
    assert.ok(s.last.text.length > 0);
    rounds++;
    if (nothingLeft(s, story)) break;
    s = nextRound(s, story);
  }
  assert.ok(rounds >= 20, `${rounds} rounds`);
  assert.equal(s.ending, null);
});

test('arriving late at a timed goal still tells the scene, and the walk goes on', () => {
  let s = begin(startSession(story, { mode: 'run', now: 0 }), story);
  const timed = story.goals.find((g) => g.leg === 'timed');
  const option = { thing: `${timed.thing}/1`, kind: 'corner', dist: 300 };
  s = setGoal(s, { ...story, goals: [timed] }, [option], { now: 0 });
  assert.ok(goalsOf(s).timer);
  s = finishEffort(chooseLead(s, s.offer[0], 'place'), story, 'fail', { now: 3600000 });
  s = resolveGoal(s, story, option, { now: 3600000 });
  assert.equal(listGoals(s, story).log.at(-1).why, 'late');
  assert.equal(listGoals(s, story).log.at(-1).said, timed.late);
  assert.equal(s.phase, 'found');
  assert.equal(nextRound(s, story).phase, 'choose');
});

// A save as the practice mode wrote it, in the middle of a stretch.
test('a game saved in practice mode loads and carries on as a walk', () => {
  const started = begin(startSession(story, { mode: 'run', now: 0 }), story);
  const mid = chooseLead(started, started.offer[0], 'rank');
  const up = upgradeSave(JSON.parse(JSON.stringify(mid)), story, 1);
  const on = carryOn(up);
  assert.equal(on.phase, 'choose');
  assert.equal(on.current, null);
  assert.equal(on.round, 1);
  assert.ok(on.offer.length > 0);
  assert.equal(carryOn(started), started, 'anything else is left as it was');
});
