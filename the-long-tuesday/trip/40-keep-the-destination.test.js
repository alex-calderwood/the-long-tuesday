import test from 'node:test';
import assert from 'node:assert/strict';
import { DEST, STOP, destWay, whyNot, armedHome, newTrip, upgradeTrip, placesAhead, legsAhead, metersAhead, nextWay, reachedStop, metersInAll } from './40-keep-the-destination.js';

const here = { lat: 40.73, lon: -74 }, park = { name: 'Union Square', lat: 40.7359, lon: -73.9911 };

test('the destination is a way of its own, never a storylet', () => {
  const w = destWay(here, park);
  assert.equal(w.thing, DEST); assert.equal(w.name, 'Union Square'); assert.equal(w.fit, true);
  assert.ok(w.dist > 900 && w.dist < 1100); assert.ok(w.bearing > 40 && w.bearing < 60);
});
test('more than 8 km is too far, under 50 m is here already; with no location or no destination nothing is wrong', () => {
  assert.equal(whyNot(here, park), null);
  assert.equal(whyNot(here, { lat: 40.83, lon: -74 }), 'far');
  assert.equal(whyNot(here, { lat: 40.7302, lon: -74 }), 'here');
  assert.equal(whyNot(null, park), null); assert.equal(whyNot(here, null), null);
});
test('an old save with a time keeps its destination and lets go of the time; an old loop carries on with no destination', () => {
  const old = { dest: { ...park, extra: 1 }, by: 5000000, setting: 1.4, legs: [], stops: [], direct: true, loop: false };
  assert.deepEqual(upgradeTrip(old), { dest: park });
  assert.deepEqual(upgradeTrip(JSON.parse(JSON.stringify(newTrip(park)))), { dest: park });
  assert.deepEqual(upgradeTrip(newTrip({ ...park, kind: 'green' })), { dest: { ...park, kind: 'green' } }, 'the kind of place is kept');
  assert.deepEqual(newTrip({ ...park, kind: 'dest' }), { dest: park });
  assert.equal(upgradeTrip({ ...old, loop: true }), null);
  for (const bad of [undefined, null, 'x', {}, { dest: {} }]) assert.equal(upgradeTrip(bad), null);
});

// ---- stops on the way ----
const north = (m) => ({ name: `N${m}`, lat: here.lat + m / 111195, lon: here.lon });
const home = north(0), a = north(500), b = north(1000), c = north(1500);

test('a trip with no stops is as it was; with stops it keeps them in order and how many are behind you', () => {
  assert.deepEqual(newTrip(park, []), { dest: park });
  assert.deepEqual(newTrip(c, [a, { ...b, kind: 'dest', extra: 1 }]), { dest: c, stops: [a, b], reached: 0 });
});
test('a saved trip keeps good stops, drops broken ones, and still counts the ones behind you', () => {
  const t = { dest: c, stops: [null, a, { name: 'x' }, b], reached: 2 };
  assert.deepEqual(upgradeTrip(t), { dest: c, stops: [a, b], reached: 1 });
  assert.deepEqual(upgradeTrip({ dest: c, stops: [a], reached: 9 }), { dest: c, stops: [a], reached: 1 });
  assert.deepEqual(upgradeTrip({ dest: c, stops: 'x', reached: 1 }), { dest: c });
  assert.deepEqual(upgradeTrip({ dest: c, stops: [{}], reached: 1 }), { dest: c });
  assert.deepEqual(upgradeTrip({ dest: c, stops: [{ ...a, after: 2 }], reached: 1 }), { dest: c, stops: [{ ...a, after: 2 }], reached: 1 }, 'when it was reached is kept');
});
test('the next place, the legs ahead and the meters over all of them', () => {
  const t = newTrip(c, [a, b]);
  assert.deepEqual(placesAhead(t).map((p) => p.name), ['N500', 'N1000', 'N1500']);
  assert.deepEqual(legsAhead(home, t).map((l) => Math.round(l.meters)), [500, 500, 500]);
  assert.equal(Math.round(metersAhead(home, t)), 1500);
  const w = nextWay(home, t);
  assert.deepEqual([w.thing, w.kind, w.name, w.n, w.of, w.then, Math.round(metersInAll(w)), Math.round(w.dist)], [STOP, 'stop', 'N500', 1, 2, 'N1000', 1500, 500]);
  assert.deepEqual(w.later.map((p) => [p.name, p.kind]), [['N1000', 'stop'], ['N1500', 'dest']]);
  const last = { ...t, reached: 2 };
  assert.deepEqual(nextWay(home, last), destWay(home, c));
  assert.equal(Math.round(metersAhead(home, newTrip(a))), 500);
});
test('a stop is reached once, in order, and never the one after it first', () => {
  const t = newTrip(c, [a, b]);
  assert.equal(reachedStop(home, t, 8), null);
  assert.equal(reachedStop(b, t, 8), null, 'stop 2 before stop 1 is nothing');
  assert.equal(reachedStop(c, t, 8), null, 'nor the destination');
  const one = reachedStop(a, t, 8, 3);
  assert.equal(one.reached, 1); assert.equal(one.stops[0].after, 3);
  assert.equal(reachedStop(a, one, 8), null, 'never twice');
  assert.equal(reachedStop(b, one, 8).reached, 2);
  assert.equal(reachedStop(c, { ...t, reached: 2 }, 8), null, 'the destination is not a stop');
  assert.equal(reachedStop(a, newTrip(c), 8), null);
  assert.equal(reachedStop(a, null, 8), null);
});
// ---- a loop ----
const start = { name: 'the start', lat: home.lat, lon: home.lon, home: true };
test('a loop keeps its start as the destination, marked as home, and whether you have been away from it', () => {
  assert.deepEqual(newTrip(start, [a]), { dest: start, stops: [a], reached: 0 });
  assert.deepEqual(upgradeTrip({ dest: start, away: true }), { dest: start, away: true });
  assert.deepEqual(upgradeTrip({ dest: start, stops: [a], reached: 1, away: true }), { dest: start, stops: [a], reached: 1, away: true });
  assert.equal('loop' in newTrip(start), false);
});
test('home is not offered until every stop is behind you and you have been over 100 m from it once', () => {
  const none = newTrip(start), one = newTrip(start, [north(60)]);
  assert.equal(nextWay(home, none), null);
  assert.equal(nextWay(home, one).thing, STOP);
  assert.equal(nextWay(home, one).then, 'back to the start');
  assert.equal(nextWay(home, { ...one, reached: 1 }), null);
  assert.equal(armedHome(north(90), none, 8), null);
  assert.equal(armedHome(north(150), none, 80), null, 'a reading that unsure says nothing');
  const away = armedHome(north(150), none, 8);
  assert.equal(away.away, true);
  assert.equal(armedHome(north(150), away, 8), null, 'once');
  assert.equal(armedHome(north(150), newTrip(c), 8), null, 'only a loop');
  const w = nextWay(north(150), away);
  assert.deepEqual([w.thing, w.kind, w.name, w.home], [DEST, 'dest', 'Back to the start', true]);
});
