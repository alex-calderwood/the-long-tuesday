import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import { glimpseAt, noteAt, arriveAt, tellMore, hasMore, waitingNear, toldNear, forgetFar, TURN_BACK_METERS } from './32-keep-the-places.js';

const story = tinyHub();
const home = { lat: 40.7308, lon: -73.9973 };
const north = (m) => ({ lat: home.lat + m / 111195, lon: home.lon });
const spot = (thing, m) => ({ thing, kind: 'transit', name: `${thing} stop`, ...north(m), dist: m });
const begin = () => S.begin(S.startSession(story, { mode: 'run', now: 0 }), story);

test('a glimpse is told once, is kept in the script and logged, and moves nothing on', () => {
  const s0 = begin();
  const { session: s, text } = glimpseAt(s0, story, spot('hub/1', 100), 1000);
  assert.equal(text, S.beatOf(story, 'hub/1').glimpse);
  assert.deepEqual(s.told.map((t) => [t.kind, t.key, t.where]), [['glimpse', 'hub/1', 'hub/1 stop']]);
  assert.deepEqual(s.walk.events, [{ kind: 'glimpsed', at: 1000, key: 'hub/1', place: 'transit', name: 'hub/1 stop' }]);
  for (const k of ['done', 'log', 'named', 'carrying', 'offer', 'round']) assert.deepEqual(s[k], s0[k], k);
  const again = glimpseAt(s, story, spot('hub/1', 100), 2000);
  assert.equal(again.text, ''); assert.equal(again.session, s);
});
test('a storylet only glimpsed still waits at that same place while you are near enough to turn around, and not after', () => {
  const { session: s } = glimpseAt(begin(), story, spot('hub/1', 100), 0);
  const [w] = waitingNear(s, story, north(200));
  assert.deepEqual([w.thing, w.name, w.kind, w.lat, w.passed], ['hub/1', 'hub/1 stop', 'transit', north(100).lat, true]);
  assert.equal(waitingNear(s, story, north(100 + TURN_BACK_METERS + 5)).length, 0);
  assert.equal(forgetFar(s, north(100 + TURN_BACK_METERS + 5)).places.length, 0);
  assert.equal(forgetFar(s, north(200)).places.length, 1);
});
test('once its scene is told it waits no longer, but the place is kept so you can come back for "more", told once', () => {
  let { session: s } = glimpseAt(begin(), story, spot('hub/1', 100), 0);
  s = arriveAt(S.finishEffort(S.chooseLead(s, 'hub/1', 'place'), story, 'success', { place: 'transit', where: 'hub/1 stop', now: 5000 }), spot('hub/1', 100), 5000);
  assert.deepEqual(waitingNear(s, story, north(100)), []);
  assert.deepEqual(toldNear(s, north(150)).map((p) => p.thing), ['hub/1']);
  assert.equal(s.walk.events.at(-1).kind, 'arrived');
  assert.equal(hasMore(s, story, 'hub/1'), true);
  const m = tellMore(s, story, 'hub/1', 9000);
  assert.match(m.text, /^More hub 1/);
  assert.deepEqual([m.session.told.at(-1).kind, m.session.told.at(-1).where], ['more', 'hub/1 stop']);
  assert.equal(hasMore(m.session, story, 'hub/1'), false);
  assert.equal(tellMore(m.session, story, 'hub/1', 9000).text, '');
  assert.equal(hasMore(s, story, 'hub/2'), false, 'not arrived at');
});
test('passing and turning back are logged with the kind of place', () => {
  const s = noteAt(noteAt(begin(), 'passed', spot('hub/1', 1), 10), 'turned back', spot('hub/1', 1), 20);
  assert.deepEqual(s.walk.events.map((e) => [e.kind, e.place, e.at]), [['passed', 'transit', 10], ['turned back', 'transit', 20]]);
});
test('an old beat has no glimpse and no more', () => {
  const st = tinyHub(); Object.assign(st.stories[0].beats[0], { isScene: false, glimpse: undefined, more: undefined });
  const s = begin();
  assert.equal(glimpseAt(s, st, spot('hub/1', 1), 0).text, '');
});
