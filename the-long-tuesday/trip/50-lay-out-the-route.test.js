import test from 'node:test';
import assert from 'node:assert/strict';
import { routeLegs, canOneWay, loopNow, routeTrouble, planTrip, bestOrder, orderCanMatter, marked, readDraft, MOST_PLACES } from './50-lay-out-the-route.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

const here = { lat: 40.73, lon: -74 };
const north = (m, east = 0) => ({ name: `N${m}${east ? `E${east}` : ''}`, lat: here.lat + m / 111195, lon: here.lon + east / (111195 * Math.cos((here.lat * Math.PI) / 180)) });
const a = north(500), b = north(1000), c = north(1500);
const meters = (legs) => Math.round(legs.reduce((s, l) => s + l.meters, 0));
const names = (list) => list.map((p) => p.name);

test('the legs: from here, or from the first place when there is no location; a loop goes back', () => {
  assert.equal(meters(routeLegs({ here, shared: true, places: [a, b], loop: true })), 2000);
  assert.equal(meters(routeLegs({ here, shared: true, places: [a, b], loop: false })), 1000);
  assert.equal(meters(routeLegs({ shared: false, places: [a, b, c], loop: true })), 2000);
  assert.equal(meters(routeLegs({ shared: false, places: [a, c], loop: false })), 1000);
  assert.deepEqual(routeLegs({ here, shared: true, places: [], loop: true }), [], 'a loop with no places has no legs');
  assert.deepEqual(routeLegs({ shared: false, places: [a], loop: true }), []);
  assert.deepEqual(routeLegs({ shared: true, places: [a], loop: true }), [], 'no position yet');
});
test('one way is there when it can be; else the walk is a loop', () => {
  assert.equal(canOneWay({ shared: true, places: [] }), false);
  assert.equal(canOneWay({ shared: true, places: [a] }), true);
  assert.equal(canOneWay({ shared: false, places: [a] }), false);
  assert.equal(canOneWay({ shared: false, places: [a, b] }), true);
  assert.equal(loopNow({ shared: true, places: [], loop: false }), true);
  assert.equal(loopNow({ shared: true, places: [a], loop: false }), false);
});
test('a single leg too long or too short is trouble, and it says which; long in all is fine', () => {
  const far = north(9000), say = (o) => { const t = routeTrouble(routeLegs({ here, shared: true, ...o })); return t && [t.why, t.leg.from.name || null, t.leg.to.name]; };
  assert.equal(say({ places: [north(7000), north(14000)], loop: false }), null, '14 km in all');
  assert.deepEqual(say({ places: [a, north(9500)], loop: false }), ['far', 'N500', 'N9500']);
  assert.deepEqual(say({ places: [north(7000), north(14000)], loop: true }), ['far', 'N14000', 'the start'], 'the way home counts');
  assert.deepEqual(say({ places: [far], loop: false }), ['far', null, 'N9000']);
  assert.deepEqual(say({ places: [north(20)], loop: true }), ['here', null, 'N20']);
  assert.deepEqual(say({ places: [a, north(520), b], loop: true }), ['here', 'N500', 'N520']);
  assert.equal(say({ places: [], loop: true }), null);
});
test('the trip of each of the four ways in', () => {
  const home = { name: 'the start', lat: here.lat, lon: here.lon, home: true };
  assert.deepEqual(planTrip({ here, shared: true, places: [a, b], loop: true }), { dest: home, stops: [a, b] });
  assert.deepEqual(planTrip({ here, shared: true, places: [], loop: true }), { dest: home, stops: [] });
  assert.deepEqual(planTrip({ here, shared: true, places: [a, b], loop: false }), { dest: b, stops: [a] });
  assert.deepEqual(planTrip({ shared: false, places: [a, b, c], loop: true }), { dest: { ...a, home: true }, stops: [b, c] });
  assert.deepEqual(planTrip({ shared: false, places: [a, b, c], loop: false }), { dest: c, stops: [b] });
  assert.deepEqual(planTrip({ shared: false, places: [a], loop: false }), { dest: { ...a, home: true }, stops: [] });
  assert.equal(planTrip({ shared: false, places: [], loop: true }), null);
});
// Every order of the places that may move, tried one by one.
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));
const random = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
test('best order is the shortest there is, by brute force, and never longer than what was given', () => {
  const r = random(7);
  for (let k = 0; k < 120; k++) {
    const n = 2 + (k % 6), places = Array.from({ length: n }, (_, i) => ({ ...north(r() * 3000 - 1500, r() * 3000 - 1500), name: `P${i}` }));
    const shared = k % 2 === 0, loop = k % 4 < 2;
    if (!loop && places.length < 2) continue;
    const o = { here, shared, places, loop }, got = bestOrder(o);
    assert.deepEqual([...names(got)].sort(), [...names(places)].sort());
    const head = shared ? [] : places.slice(0, 1), tail = loop ? [] : places.slice(-1);
    const free = places.slice(head.length, places.length - tail.length);
    const least = Math.min(...orders(free).map((p) => meters(routeLegs({ ...o, places: [...head, ...p, ...tail] }))));
    assert.ok(Math.abs(meters(routeLegs({ ...o, places: got })) - least) <= 1, `${k}`);
    assert.ok(meters(routeLegs({ ...o, places: got })) <= meters(routeLegs(o)) + 1);
    if (head.length) assert.equal(got[0].name, places[0].name, 'the start stays');
    if (tail.length) assert.equal(got.at(-1).name, places.at(-1).name, 'the destination stays');
    if (loop) { const pts = shared ? [here, ...got] : got; assert.ok(distanceMeters(pts[0], pts.at(-1)) >= distanceMeters(pts[0], pts[1]) - 0.01, 'the longer of the two ends is the way home'); }
  }
});
test('ten places are ordered quickly, and order matters only from the count at which it can change the length', () => {
  const places = Array.from({ length: MOST_PLACES }, (_, i) => north((i * 733) % 2000, (i * 419) % 1700));
  const t = Date.now(); bestOrder({ here, shared: true, places, loop: true }); assert.ok(Date.now() - t < 1000);
  assert.equal(MOST_PLACES, 10);
  const can = (shared, loop, n) => orderCanMatter({ shared, loop, places: places.slice(0, n) });
  assert.deepEqual([can(true, true, 2), can(true, true, 3), can(true, false, 2), can(true, false, 3)], [false, true, false, true]);
  assert.deepEqual([can(false, true, 3), can(false, true, 4), can(false, false, 3), can(false, false, 4)], [false, true, false, true]);
});
test('each place has its mark, and an old saved destination is one place, a loop by default', () => {
  const kinds = (o) => marked({ places: [a, b, c], ...o }).map((p) => p.kind + (p.n || ''));
  assert.deepEqual(kinds({ shared: true, loop: true }), ['stop1', 'stop2', 'stop3']);
  assert.deepEqual(kinds({ shared: true, loop: false }), ['stop1', 'stop2', 'dest']);
  assert.deepEqual(kinds({ shared: false, loop: true }), ['start', 'stop1', 'stop2']);
  assert.deepEqual(readDraft({ dest: a }), { places: [a], loop: true });
  assert.deepEqual(readDraft({ places: [a, null, { name: 'x' }, b], loop: true }), { places: [a, b], loop: true });
  assert.equal(readDraft(null), null);
  assert.equal(readDraft({ dest: {} }), null);
});
