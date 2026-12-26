import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub, scene } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import { glimpseAt, arriveAt, tellMore, noteTold } from './32-keep-the-places.js';
import { addSpot } from './78-fill-the-spots.js';
import { fillTheMenu } from './70-fill-the-menu.js';

const story = { ...tinyHub(), goals: [{ id: 'g', kind: 'food', short: 's', line: 'Find some lunch.' }] };
const begin = () => ({ ...S.begin(S.startSession(story, { mode: 'run', now: 1000 }), story), opening: '' });
const spot = (key) => ({ thing: key, kind: S.beatOf(story, key).livesAt[0], name: `${key} place`, lat: 40.7, lon: -74 });
const arrive = (s, key, now) => arriveAt(S.finishEffort(S.chooseLead({ ...s, offer: [key] }, key, 'place'), story, 'success', { place: spot(key).kind, where: spot(key).name, now }), spot(key), now);

test('with nothing shown yet every part is empty', () => {
  assert.deepEqual(fillTheMenu(begin(), story), { carrying: [], happened: [], goal: '', script: [] });
  assert.deepEqual(fillTheMenu(null, story), { carrying: [], happened: [], goal: '', script: [] });
});
test('what you carry, what has happened with its place, oldest first, and the goal you have now', () => {
  let s = S.nextRound(arrive(begin(), 'hub/1', 2000), story);
  s = { ...arrive(s, 'hub/2', 3000), goals: { current: 'g', log: [] } };
  const m = fillTheMenu(s, story);
  assert.deepEqual(m.carrying, [{ id: 'can', name: 'A can of soup', text: 'It is warm.', icon: story.things[0].icon }]);
  assert.deepEqual(m.happened, [{ key: 'hub/1', text: 'Recap hub 1.', where: 'hub/1 place', kind: 'transit' }, { key: 'hub/2', text: 'Recap hub 2.', where: 'hub/2 place', kind: 'food' }]);
  assert.equal(m.goal, 'Find some lunch.');
});
test('the script has every word that was shown, in order: the opening, titles, glimpses, whole scenes and what came after', () => {
  const st = tinyHub(); st.stories[0].beats[0] = scene('hub', 1, { promise: 'A bus is singing.', glimpse: '[ann] "Taxi!" shouts a woman at a bus.', more: 'She looks at you.\n\n"Still here?" she says.' });
  let s = { ...S.begin(S.startSession(st, { mode: 'run', now: 1000 }), st), opening: 'It is Tuesday.\n\nYou go out.' };
  assert.deepEqual(fillTheMenu(s, st).script, [{ key: '', where: '', time: 1000, lines: ['It is Tuesday.', 'You go out.'] }]);
  s = addSpot(s, st, { key: 'hub/1', place: spot('hub/1') }, 1500);
  s = glimpseAt(s, st, spot('hub/1'), 1600).session;
  s = tellMore(arrive(s, 'hub/1', 2000), st, 'hub/1', 2500).session;
  const { script } = fillTheMenu(s, st), b = st.stories[0].beats[0];
  assert.equal(script.length, 2); assert.deepEqual([script[1].where, script[1].time], ['hub/1 place', 1500]);
  assert.deepEqual(script[1].lines, ['A bus is singing.', b.glimpse, { title: st.stories[0].name }, ...s.last.text.split('\n\n'), 'She looks at you.', '"Still here?" she says.']);
  s = noteTold(arrive(S.nextRound(s, st), 'hub/2', 3000), st, 'line', { thing: 'hub/2' }, 'Keep going.', 3100);
  const all = JSON.stringify(fillTheMenu(s, st).script);
  for (const t of s.told) for (const p of t.text.split('\n\n')) assert.ok(all.includes(JSON.stringify(p)), p);
  assert.match(all, /Keep going\./);
  assert.equal(fillTheMenu(s, st).happened.length, 2, 'a title or a glimpse is not something that happened');
});
test('a scene whose storylet has gone is shown as it was told', () => {
  const s = begin();
  s.told = [{ at: 0, kind: 'scene', key: 'gone/1', place: 'food', where: 'Here', with: [], text: 'He looks up. "Hi," he says.' }];
  assert.deepEqual(fillTheMenu(s, story).script.at(-1).lines, ['He looks up. "Hi," he says.']);
});
test('a place whose name is not known is headed by its kind', () => {
  const s = begin();
  s.told = [{ at: 0, kind: 'scene', key: 'hub/1', place: 'transit', where: '', with: [], text: '"Hi," she says.' }];
  assert.equal(fillTheMenu(s, story).script[0].where, 'Subway');
});
