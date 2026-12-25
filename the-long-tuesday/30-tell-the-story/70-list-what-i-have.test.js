import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyStory } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';
import { listWhatIHave } from './70-list-what-i-have.js';

const story = tinyStory();

test('at the start nobody is met and nothing is started', () => {
  const r = listWhatIHave(null, story);
  assert.deepEqual(r.people, []);
  assert.deepEqual(r.stories, []);
});

test('people you met, with their icon, how often, and the last thing that happened with them; stories with how far along', () => {
  let s = S.begin(S.startSession(story, { mode: 'run' }), story);
  for (const k of ['one/1', 'one/2']) s = S.nextRound(S.finishEffort(S.chooseLead(s, k, 'place'), story, 'slip'), story);
  s = S.finishEffort(S.chooseLead(s, 'one/3', 'place'), story, 'fail');
  const r = listWhatIHave(s, story);
  assert.deepEqual(r.people.map((p) => [p.id, p.seen, p.latest]), [['cat', 2, 'recap one/3'], ['ann', 1, 'recap one/1'], ['bob', 1, 'recap one/2']]);
  assert.ok(r.people[0].icon.startsWith('<svg') && r.people[0].name === 'Cat');
  assert.deepEqual(r.stories.map((x) => [x.id, x.done, x.total, x.closed]), [['one', 3, 3, true]]);
});
