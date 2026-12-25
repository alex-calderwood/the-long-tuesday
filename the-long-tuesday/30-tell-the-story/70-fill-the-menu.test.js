import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import { glimpseAt, arriveAt, tellMore } from './32-keep-the-places.js';
import { fillTheMenu } from './70-fill-the-menu.js';

const story = { ...tinyHub(), goals: [{ id: 'g', kind: 'food', short: 's', line: 'Find some lunch.' }] };
const begin = () => S.begin(S.startSession(story, { mode: 'run', now: 1000 }), story);
const spot = (key) => ({ thing: key, kind: S.beatOf(story, key).livesAt[0], name: `${key} place`, lat: 40.7, lon: -74 });
const arrive = (s, key, now) => arriveAt(S.finishEffort(S.chooseLead({ ...s, offer: [key] }, key, 'place'), story, 'success', { place: spot(key).kind, where: spot(key).name, now }), spot(key), now);

test('at the start every part is empty', () => {
  assert.deepEqual(fillTheMenu(begin(), story), { carrying: [], happened: [], goal: '', script: [] });
  assert.deepEqual(fillTheMenu(null, story), { carrying: [], happened: [], goal: '', script: [] });
});
test('what you carry, what has happened with its place, oldest first, and the goal you have now', () => {
  let s = S.nextRound(arrive(begin(), 'hub/1', 2000), story);
  s = { ...arrive(s, 'hub/2', 3000), goals: { current: 'g', log: [] } };
  const m = fillTheMenu(s, story);
  assert.deepEqual(m.carrying, [{ id: 'can', name: 'A can of soup', text: 'It is warm.', icon: story.things[0].icon }]);
  assert.deepEqual(m.happened, [{ key: 'hub/1', text: 'Recap hub 1.', where: 'hub/1 place' }, { key: 'hub/2', text: 'Recap hub 2.', where: 'hub/2 place' }]);
  assert.equal(m.goal, 'Find some lunch.');
});
test('the script: a heading for each place, who is there, and each sentence that holds a quotation, as written', () => {
  let s = arrive(begin(), 'hub/1', 2000);
  assert.deepEqual(fillTheMenu(s, story).script, [], 'nobody has said anything yet');
  s = tellMore(s, story, 'hub/1', 2500).session;
  assert.deepEqual(fillTheMenu(s, story).script, [{ key: 'hub/1', where: 'hub/1 place', time: 2000, cast: ['A woman in a red hat', 'an orange cat'], lines: ['"Still here?" she asks.'] }]);
  s = arrive(S.nextRound(s, story), 'hub/2', 3000);
  const m = fillTheMenu(s, story);
  assert.deepEqual(m.script.map((x) => x.lines), [['"Still here?" she asks.'], ['"Ann," says a voice.', '"Give them the can."']]);
  assert.deepEqual(m.script[1].cast, ['Ann', 'an orange cat'], 'her name has been learned');
  assert.equal(m.script[0].cast[0], 'Ann', 'and it is used from then on');
});
test('a glimpse is in the script too, when somebody speaks in it, and it is not among the things that happened', () => {
  const st = tinyHub(); st.stories[0].beats[0].glimpse = 'A woman shouts "Taxi!" at a bus.';
  const m = fillTheMenu(glimpseAt(begin(), st, spot('hub/1'), 1500).session, st);
  assert.deepEqual(m.script.map((x) => [x.where, x.lines]), [['hub/1 place', ['A woman shouts "Taxi!" at a bus.']]]);
  assert.deepEqual(m.happened, []);
});
test('a place whose name is not known is headed by its kind', () => {
  const s = begin();
  s.told = [{ at: 0, kind: 'scene', key: 'hub/1', place: 'transit', where: '', with: [], text: '"Hi," she says.' }];
  assert.equal(fillTheMenu(s, story).script[0].where, 'Subway');
});
