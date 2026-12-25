import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchPlaces, isPassed } from './65-pass-the-places.js';

const home = { lat: 40.7308, lon: -73.9973 };
const at = (n, e = 0, more = {}) => ({ lat: home.lat + n / 111195, lon: home.lon + e / (111195 * Math.cos((home.lat * Math.PI) / 180)), accuracy: 8, speed: 3, ...more });
const deli = (e = 45) => ({ thing: 'a/1', kind: 'food', name: 'Deli', ...at(200, e) });
// runs through the readings and lists what happened as "event at n meters north"
const run = (norths, places, state = null, e = 0) => {
  const out = [];
  for (const n of norths) { const r = watchPlaces(state, at(n, e), places); state = r.state; for (const x of r.events) out.push([x.kind, n, x.option.thing]); }
  return { out, state };
};
const steps = (a, b, by = 7) => { const xs = []; for (let n = a; a < b ? n <= b : n >= b; n += a < b ? by : -by) xs.push(n); return xs; };

test('running past at 45 m: the glimpse within about 60 m, then passed once 25 m further off, then nothing', () => {
  const { out } = run(steps(0, 500), [deli()]);
  assert.deepEqual(out.map((x) => x[0]), ['glimpse', 'passed']);
  assert.ok(out[0][1] >= 155 && out[0][1] <= 175, `glimpse at ${out[0][1]}`);
  assert.ok(out[1][1] >= 245 && out[1][1] <= 262, `passed at ${out[1][1]}`);
});
test('further off than 60 m there is no glimpse, and it does not count as run past', () => {
  assert.deepEqual(run(steps(0, 500), [deli(90)]).out, []);
});
test('heading straight for a place holds the glimpse back: the scene is about to be told', () => {
  assert.deepEqual(run(steps(0, 165), [deli(0)]).out, []);
});
test('heading for it and then stopping short, or turning off, tells it after all', () => {
  const { state } = run(steps(0, 154), [deli(0)]);
  assert.deepEqual(watchPlaces(state, at(155, 0, { speed: 0 }), [deli(0)]).events.map((x) => x.kind), ['glimpse']);
  const off = [];
  let s = state;
  for (let e = 7; e < 70; e += 7) { const r = watchPlaces(s, at(154, e), [deli(0)]); s = r.state; off.push(...r.events.map((x) => x.kind)); }
  assert.equal(off[0], 'glimpse');
});
test('turning back after passing brings the place back, once for each turn', () => {
  const past = run(steps(0, 280), [deli()]);
  assert.equal(isPassed(past.state, 'a/1'), true);
  const back = run(steps(273, 200), [deli()], past.state);
  assert.deepEqual(back.out.map((x) => x[0]), ['back']);
  assert.ok(back.out[0][1] >= 250);
  assert.equal(isPassed(back.state, 'a/1'), false);
  assert.deepEqual(run(steps(207, 300), [deli()], back.state).out.map((x) => x[0]), ['passed'], 'and passing it again is passing it again');
});
test('a place carried over from an earlier leg starts as passed, so only turning back wakes it', () => {
  const held = { ...deli(), passed: true };
  assert.deepEqual(run(steps(230, 400), [held]).out, []);
  assert.deepEqual(run([...steps(230, 300), ...steps(293, 240)], [held]).out.map((x) => x[0]), ['back']);
});
test('a phone wandering on the spot passes nothing, and a reading it is unsure of is not used', () => {
  const near = run(steps(0, 200), [deli()]);
  assert.deepEqual(run([198, 203, 196, 204, 199, 202], [deli()], near.state).out, []);
  assert.deepEqual(watchPlaces(near.state, at(400, 0, { accuracy: 120 }), [deli()]).events, []);
});
