import test from 'node:test';
import assert from 'node:assert/strict';
import { DEST, destWay, whyNot, newTrip, upgradeTrip } from './40-keep-the-destination.js';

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
