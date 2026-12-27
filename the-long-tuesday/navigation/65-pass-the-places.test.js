import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchPlaces } from './65-pass-the-places.js';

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

test('coming back to a place is said once for each time', () => {
  const away = run(steps(230, 280), [deli()]);
  assert.deepEqual(away.out, []);
  const back = run(steps(273, 200), [deli()], away.state);
  assert.deepEqual(back.out.map((x) => x[0]), ['back']);
  assert.deepEqual(run(steps(207, 300), [deli()], back.state).out.map((x) => x[0]), ['passed'], 'and leaving it again is said');
});
test('a phone wandering on the spot passes nothing, and a reading it is unsure of is not used', () => {
  const near = run(steps(0, 200), [deli()]);
  assert.deepEqual(run([198, 203, 196, 204, 199, 202], [deli()], near.state).out, []);
  assert.deepEqual(watchPlaces(near.state, at(400, 0, { accuracy: 120 }), [deli()]).events, []);
});
