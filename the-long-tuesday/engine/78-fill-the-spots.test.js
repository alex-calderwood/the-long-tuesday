import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import * as H from './78-fill-the-spots.js';

const story = tinyHub();
const MIN = 60000;
const begun = (st = story) => ({ ...S.begin(S.startSession(st, { mode: 'run', now: 0 }), st), seenAt: 0 });
const place = (kind, dist, name = `${kind} ${dist}`) => ({ kind, name, dist, lat: 40.73 + dist / 111195, lon: -74 });
const finder = (places) => (kinds, meters) => places.find((p) => p.dist <= meters && (!kinds || kinds.includes(p.kind))) || null;
const next = (s, places, minutes, extra = {}) => H.nextSpot(s, extra.story || story, { find: finder(places), now: minutes * MIN, random: () => 0 });
const [kind] = story.stories[0].beats[0].livesAt;
const play = (s, key) => S.nextRound(S.finishEffort(S.chooseLead(S.setOffer(s, story, [key]), key, 'place'), story, 'success', { place: 'food', now: 0 }), story);

test('hunger grows with the minutes since anything new, and four times as fast with every spot empty', () => {
  const s = begun(), full = { ...s, spots: [{}, {}, {}] };
  assert.deepEqual([H.hungerOf(s, 1.5 * MIN), H.hungerOf(full, 6 * MIN), H.hungerOf(s, 0)], [1, 1, 0]);
  assert.equal(H.hungerOf(H.sawSomething(s, 5 * MIN), 5 * MIN), 0);
});
test('nothing is offered at the start of a walk', () => { assert.equal(next(begun(), [place(kind, 50)], 0), null); });
test('a hook at its place comes up near one at half hunger, and only a hungry player is sent further', () => {
  assert.equal(next(begun(), [place(kind, 100)], 0.8).key, 'hub/1');
  assert.equal(next(begun(), [place(kind, 300)], 0.8), null);
  assert.equal(next(begun(), [place(kind, 300)], 1.5).key, 'hub/1');
  assert.equal(next(begun(), [place(kind, 900)], 9), null);
  assert.equal(next(begun(), [place('water', 100)], 9), null, 'not at another kind of place');
});
test('a hook that begins anywhere waits for hunger, and then needs no place of its own', () => {
  const any = tinyHub(); any.stories[0].begins = 'anywhere';
  assert.equal(next(begun(any), [place('water', 100)], 0.8, { story: any }), null);
  const got = next(begun(any), [place('water', 100)], 1.5, { story: any });
  assert.deepEqual([got.key, got.place.kind], ['hub/1', 'water']);
});
test('the next storylet of an arc under way comes up at once, at its own kind of place if there is one', () => {
  const s = play(begun(), 'hub/1');
  const got = next(s, [place('square', 200), place(story.stories[0].beats[1].livesAt[0], 900)], 0);
  assert.deepEqual([got.key, got.place.dist], ['hub/2', 900]);
  assert.equal(next(s, [place('square', 200)], 0).place.kind, 'square');
});
test('three spots and no more; the hook is the words of the arc, then each storylet has its own', () => {
  const s = begun(), full = { ...s, spots: [1, 2, 3].map((i) => ({ thing: `x/${i}` })) };
  assert.equal(next(full, [place(kind, 50)], 60), null);
  const st = tinyHub(); st.stories[0].hook = 'Somebody is waiting';
  assert.deepEqual([H.wordsFor(st, 'hub/1'), H.wordsFor(st, 'hub/2'), H.wordsFor(story, 'hub/1')], ['Somebody is waiting', 'Promise hub 2', 'Promise hub 1']);
});
test('filling a spot feeds the player; one left behind is let go, and with none empty a hungry player loses the furthest', () => {
  const s = H.addSpot(begun(), story, { key: 'hub/1', place: place(kind, 400) }, 2 * MIN);
  assert.equal(H.hungerOf(s, 2 * MIN), 0);
  const at = (m) => ({ lat: 40.73 + m / 111195, lon: -74 });
  assert.equal(H.letGo(s, story, at(0), { now: 2 * MIN }), s);
  assert.equal(H.spotsOf(H.letGo(s, story, at(-900), { now: 2 * MIN })).length, 0);
  assert.equal(H.spotsOf(H.letGo(s, story, at(800), { now: 2 * MIN, passed: () => true })).length, 0, 'run past');
  const st = tinyHub(); for (const b of st.stories.flatMap((a) => a.beats)) Object.assign(b, { opens: [], takes: [] });
  const three = { ...begun(st), spots: st.stories.map((a, i) => ({ thing: a.beats[0].key, ...at(100 * (i + 1)), from: 100 })) };
  assert.equal(H.spotsOf(H.letGo(three, st, at(0), { now: 5 * MIN })).length, 3);
  assert.deepEqual(H.spotsOf(H.letGo(three, st, at(0), { now: 7 * MIN })).map((x) => x.thing), three.spots.slice(0, 2).map((x) => x.thing));
});
test('a saved walk keeps its spots, without the ones whose storylet is gone', () => {
  const s = H.addSpot(begun(), story, { key: 'hub/1', place: place(kind, 100) }, 0);
  const up = S.upgradeSave(JSON.parse(JSON.stringify({ ...s, spots: [...s.spots, { thing: 'gone/1' }] })), story, 0);
  assert.deepEqual(H.spotsOf(up).map((x) => x.thing), ['hub/1']);
});
