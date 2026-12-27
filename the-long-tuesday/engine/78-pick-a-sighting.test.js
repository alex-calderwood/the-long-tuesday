import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import * as H from './78-pick-a-sighting.js';
import { addReading, walkOf, courseOf, steadyCourse } from './08-log-the-walk.js';

const story = tinyHub();
const [kind] = story.stories[0].beats[0].livesAt;
const place = (k, dist, more = {}) => ({ kind: k, name: `${k} ${dist}`, dist, side: 'right', angle: 60, turn: { lat: 40.7303, lon: -74, side: 'right', bearing: 90, name: 'Elm Street' }, lat: 40.73 + dist / 111195, lon: -74, ...more });
const finder = (places) => (kinds) => places.find((p) => !kinds || kinds.includes(p.kind)) || null;
const begun = (st = story) => S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
const at = (s, meters) => ({ ...s, walk: { ...walkOf(s), meters } });
const next = (s, places, st = story) => H.nextSighting(s, st, { find: finder(places), now: 1000, random: () => 0 });
const play = (s, key, st = story) => S.nextRound(S.finishEffort(S.chooseLead(S.setOffer(s, st, [key]), key, 'place'), st, 'success', { place: 'food', now: 0 }), st);
const see = (s, hit, st = story) => H.showSighting(s, st, hit, 1000);

test('only the distance walked brings up a sighting: the first after 60 m, however long that takes', () => {
  const s = begun();
  assert.equal(next(at(s, 59), [place(kind, 90)]), null);
  assert.equal(H.nextSighting(at(s, 0), story, { find: finder([place(kind, 90)]), now: 9e9 }), null, 'hours go by, nothing happens');
  assert.equal(next(at(s, 60), [place(kind, 90)]).key, 'hub/1');
});
test('the next distance is short, picked by the game, and counts from the last new thing', () => {
  const picked = new Set();
  for (let i = 0; i < 40; i++) { const s = H.sawSomething({ ...at(begun(), 500), startedAt: i * 7919, seen: 1 }); picked.add(s.sightAfter); assert.ok(s.sightAfter >= H.SHORTEST_METERS && s.sightAfter <= H.LONGEST_METERS); assert.equal(H.sinceLast(s), 0); }
  assert.ok(picked.size > 15, 'not always the same');
});
test('one at a time', () => {
  const s = see(at(begun(), 60), { key: 'hub/1', place: place(kind, 90) });
  assert.ok(H.undecided(s));
  assert.equal(next(at(s, 5000), [place(kind, 90)]), null);
});
test('a new arc needs its own kind of place, unless it can begin anywhere', () => {
  assert.equal(next(at(begun(), 60), [place('water', 90)]), null);
  const any = tinyHub(); any.stories[0].begins = 'anywhere';
  assert.equal(next(at(begun(any), 60), [place('water', 90)], any).place.kind, 'water');
});
test('a sighting waits for a scene that is still being read aloud, but not for ever', () => {
  const s = begun();
  assert.deepEqual([60, 60 + H.HEAR_METERS - 10, 60 + H.HEAR_METERS].map((m) => H.isDue(at(s, m), { speaking: true })), [false, false, true]);
  assert.ok(H.isDue(at(s, 60)));
});
test('the arc they set out for is never gone: passed, something else is seen, and then it again', () => {
  const st = tinyHub();
  st.openings = [{ id: 'mine', name: 'Mine', goesTo: ['any'], opens: ['hub'], goal: 'Find Ann', opening: 'Go.', nowhere: 'Go.', unfinished: 'You did not find $daytime Ann.' }];
  st.stories.push({ ...st.stories[1], id: 'other', loose: false, begins: 'anywhere', beats: st.stories[1].beats.map((b, i) => ({ ...b, key: `other/${i + 1}`, story: 'other', needs: [], takes: [], opens: [] })) });
  let s = begun(st);
  for (const arc of ['hub', 'other', 'hub', 'hub']) {
    s = at(s, H.walkedMeters(s) + 900);
    const hit = next(s, [place(kind, 90)], st);
    assert.equal(hit.key.split('/')[0], arc);
    s = H.passSighting(see(s, hit, st), st);
  }
  assert.deepEqual(s.gone, ['other']);
});
test('what is seen is what can be seen from there, in the words of this walk, and it goes in the script', () => {
  const s = see(at(begun(), 60), { key: 'hub/1', place: place(kind, 90) });
  assert.equal(s.sighting.text, story.stories[0].beats[0].glimpse);
  assert.deepEqual([s.sighting.side, s.sighting.from, s.sighting.chosen], ['right', 90, false]);
  assert.deepEqual(s.told.map((t) => t.kind), ['glimpse']);
  const c = H.chooseSighting(s, story);
  assert.ok(c.sighting.chosen && !H.undecided(c));
  assert.deepEqual(c.told.map((t) => t.kind), ['glimpse', 'title'], 'the title is on the card once they turn toward it');
});
test('kept going: a new arc is gone for the walk', () => {
  const s = H.passSighting(see(at(begun(), 100), { key: 'hub/1', place: place(kind, 90) }), story);
  assert.equal(s.sighting, null);
  assert.deepEqual(s.gone, ['hub']);
  assert.ok(!S.available(s, story).includes('hub/1'));
  assert.equal(next(at(s, 9000), [place(kind, 90)]), null);
  assert.equal(walkOf(s).events.at(-1).kind, 'passed');
  assert.equal(H.sinceLast(s), 0, 'and the distance counts from here');
});
test('an arc they have been to is seen once more before it goes', () => {
  let s = at(play(begun(), 'hub/1'), 500);
  s = H.passSighting(see(s, { key: 'hub/2', place: place('food', 90) }), story);
  assert.ok(S.available(s, story).includes('hub/2'));
  s = H.passSighting(see(s, { key: 'hub/2', place: place('food', 90) }), story);
  assert.ok(!S.available(s, story).includes('hub/2'));
});
test('an arc under way waits for its own kind of place, then takes any; and is not seen twice running if there is something else', () => {
  let s = H.reachSighting(see(at(begun(), 60), { key: 'hub/1', place: place(kind, 90) }), story);
  s = H.sawSomething({ ...play(s, 'hub/1'), lastArc: 'hub' });
  const own = story.stories[0].beats[1].livesAt[0], far = at(s, 60 + H.LONGEST_METERS);
  assert.equal(next(far, [place(own, 90)]).key, 'hub/2');
  assert.equal(next(far, [place('art', 90)]), null);
  assert.equal(next(at(s, 60 + H.ANY_PLACE_METERS), [place('art', 90)]).key, 'hub/2');
  const two = tinyHub(); two.stories.push({ ...two.stories[1], id: 'other', loose: false, begins: 'anywhere', beats: two.stories[1].beats.map((b, i) => ({ ...b, key: `other/${i + 1}`, story: 'other', needs: [], takes: [], opens: [] })) });
  assert.equal(next(far, [place(own, 90)], two).key.split('/')[0], 'other');
});
test('what happens on the grass or by the water is never put anywhere else', () => {
  const st = tinyHub(); st.stories[0].beats[1].livesAt = ['water'];
  const s = at(H.sawSomething(play(begun(st), 'hub/1', st)), 5000);
  assert.equal(next(s, [place('corner', 90)], st), null);
  assert.equal(next(s, [place('corner', 80), place('water', 90)], st).place.kind, 'water');
});
test('the card has the hook of the arc, then each storylet has its own title', () => {
  const st = tinyHub(); st.stories[0].hook = 'Somebody is waiting';
  assert.deepEqual([H.wordsFor(st, 'hub/1'), H.wordsFor(st, 'hub/2'), H.wordsFor(story, 'hub/1')], ['Somebody is waiting', 'Promise hub 2', 'Promise hub 1']);
});
test('a saved walk keeps its sighting and what is gone; one from before, with places waiting, lets them go', () => {
  const s = see(at(begun(), 60), { key: 'hub/1', place: place(kind, 90) }), copy = (x) => S.upgradeSave(JSON.parse(JSON.stringify(x)), story, 0);
  assert.equal(copy({ ...s, gone: ['left'] }).sighting.thing, 'hub/1');
  assert.deepEqual(copy({ ...s, gone: ['left'] }).gone, ['left']);
  assert.equal(copy({ ...s, sighting: { ...s.sighting, thing: 'gone/1' } }).sighting, null);
  assert.equal(copy({ ...s, sighting: { ...s.sighting, side: 'ahead' } }).sighting, null, 'nothing is straight ahead any more');
  assert.equal(copy({ ...s, sighting: { ...s.sighting, turn: undefined } }).sighting, null, 'nor away from a corner');
  const old = copy({ ...begun(), spots: [{ thing: 'hub/1' }], seenAt: 5 });
  assert.deepEqual([old.spots, old.seenAt, old.sighting], [undefined, undefined, null]);
});
test('the walk counts its meters, and knows which way it is going', () => {
  let w = walkOf(null);
  for (let m = 0; m <= 300; m += 5) w = addReading(w, { lat: 40.73 + m / 111195, lon: -74, t: m * 1000, accuracy: 5 });
  assert.ok(Math.abs(w.meters - 300) < 12, `${w.meters}`);
  assert.ok(Math.abs(courseOf({ walk: w }, { lat: 40.73 + 300 / 111195, lon: -74 })) < 1);
  assert.equal(courseOf({ walk: walkOf(null) }, { lat: 40.73, lon: -74 }), null);
});
test('just after a corner nobody has a way they are going, until it is clear', () => {
  const at = (n, e) => ({ lat: 40.73 + n / 111195, lon: -74 + e / (111195 * Math.cos((40.73 * Math.PI) / 180)) });
  const go = (points) => { let w = walkOf(null), t = 0; for (const [n, e] of points) w = addReading(w, { ...at(n, e), t: (t += 3000), accuracy: 5, speed: 1.6 }, 0); return { walk: w }; };
  const up = Array.from({ length: 41 }, (_, i) => [i * 5, 0]), right = (m) => Array.from({ length: m / 5 }, (_, i) => [200, (i + 1) * 5]);
  assert.ok(Math.abs(steadyCourse(go(up), at(200, 0), 2)) < 1);
  assert.equal(steadyCourse(go([...up, ...right(5)]), at(200, 5), 90), null, 'the phone knows at once');
  assert.equal(steadyCourse(go([...up, ...right(30)]), at(200, 30)), null, 'without it the path does, a little later');
  assert.ok(Math.abs(steadyCourse(go([...up, ...right(100)]), at(200, 100), 90) - 90) < 1);
});
