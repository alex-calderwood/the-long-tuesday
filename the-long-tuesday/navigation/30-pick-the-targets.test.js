import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidates, hasArrived, arrivalRadius } from './30-pick-the-targets.js';

const me = { lat: 40.73, lon: -74 };
// a place `m` meters from me toward `deg` (0 north, 90 east)
const at = (m, deg) => ({ lat: me.lat + (m * Math.cos((deg * Math.PI) / 180)) / 110574, lon: me.lon + (m * Math.sin((deg * Math.PI) / 180)) / (111320 * Math.cos((me.lat * Math.PI) / 180)) });
const place = (kind, name, m, deg) => ({ kind, name, ...at(m, deg) });
const data = {
  streets: [],
  corners: [{ names: ['A St', 'B St'], ...at(150, 200) }],
  places: [place('green', 'Park One', 300, 0), place('green', 'Park Two', 250, 20), place('water', 'Pond', 400, 120), place('transit', 'Station', 350, 240), place('food', 'Cafe', 200, 300), place('faith', 'Chapel', 50, 90), place('civic', 'Far Hall', 5000, 45)],
};
test('candidates are between 100 m and 700 m away and carry their bearing and distance', () => {
  const c = candidates(me, data);
  assert.ok(c.every((x) => x.dist >= 100 && x.dist <= 700));
  assert.ok(!c.some((x) => x.name === 'Chapel' || x.name === 'Far Hall'));
  assert.ok(c.some((x) => x.kind === 'corner' && x.name === 'A St & B St'));
  assert.deepEqual(c.map((x) => x.dist), [...c.map((x) => x.dist)].sort((a, b) => a - b));
});

test('you arrive inside 30 m, or inside your phone\'s own doubt up to 50 m', () => {
  const o = place('green', 'P', 40, 0);
  assert.equal(hasArrived(me, o, 5), false);
  assert.equal(hasArrived(me, o, 45), true);
  assert.equal(hasArrived(me, place('green', 'P', 25, 0), 5), true);
  assert.equal(arrivalRadius(500), 50);
  assert.equal(arrivalRadius(undefined), 30);
});
