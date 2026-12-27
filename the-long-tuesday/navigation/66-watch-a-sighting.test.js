import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchSighting } from './66-watch-a-sighting.js';

const at = (n, e, more = {}) => ({ lat: 40.73 + n / 111195, lon: -74 + e / (111195 * Math.cos((40.73 * Math.PI) / 180)), accuracy: 8, speed: 1.4, ...more });
const line = ([n0, e0], [n1, e1], by = 5) => { const d = Math.hypot(n1 - n0, e1 - e0), k = Math.ceil(d / by); return Array.from({ length: k + 1 }, (_, i) => [n0 + ((n1 - n0) * i) / k, e0 + ((e1 - e0) * i) / k]); };
// Walks through the points until something happens. noise: meters the phone is wrong by, a different way each time.
const follow = (points, sighting, { noise = 0, more = {}, ...opts } = {}) => {
  let state = null, i = 0;
  for (const [n, e] of points) {
    const r = watchSighting(state, at(n + noise * Math.sin(i * 2.3), e + noise * Math.cos(i * 1.7), more), sighting, opts); state = r.state; i++;
    if (r.happened) return { happened: r.happened, at: [Math.round(n), Math.round(e)], late: !!r.late };
  }
  return { happened: null };
};
// Seen 40 m in front of a corner; the street there leads to it.
const turn = { ...at(40, 0), bearing: 90 };
const right = { ...at(50, 80), side: 'right', course: 0, angle: 58, from: 94, turn };

test('going straight on past the corner is keeping going', () => {
  const r = follow(line([0, 0], [300, 0]), right);
  assert.equal(r.happened, 'passed');
  assert.ok(r.at[0] >= 65 && r.at[0] <= 85, `${r.at}`);
});
test('turning at the corner is said within a few steps', () => {
  const r = follow([...line([0, 0], [40, 0]), ...line([40, 0], [40, 80])], right);
  assert.deepEqual([r.happened, r.late], ['toward', false]);
  assert.ok(r.at[1] <= 45, `${r.at}`);
  const wide = follow([...line([0, 0], [55, 0]), ...line([55, 0], [55, 80])], right);
  assert.deepEqual([wide.happened, wide.late], ['toward', false], 'also from the far side of the street');
  assert.equal(follow(line([0, 0], [50, 80]), right).happened, 'toward', 'and straight across a square');
});
test('nothing is decided before the corner', () => assert.equal(follow(line([0, 0], [38, 0]), right).happened, null));
test('the street leads there even when it does not point straight at the place', () => {
  const off = { ...at(-20, 100), side: 'right', course: 0, angle: 100, from: 102, turn };
  assert.equal(follow([...line([0, 0], [40, 0]), ...line([40, 0], [40, 80])], off).happened, 'toward');
  assert.equal(follow(line([0, 0], [300, 0]), off).happened, 'passed');
});
test('a phone that is a few meters wrong changes neither', () => {
  for (const noise of [2, 4, 6]) {
    assert.equal(follow(line([0, 0], [300, 0]), right, { noise }).happened, 'passed', `${noise}`);
    assert.equal(follow([...line([0, 0], [40, 0]), ...line([40, 0], [40, 80])], right, { noise }).happened, 'toward', `${noise}`);
  }
});
test('turning the other way, or around, is keeping going', () => {
  assert.equal(follow([...line([0, 0], [40, 0]), ...line([40, 0], [40, -200])], right).happened, 'passed');
  assert.equal(follow(line([0, 0], [-200, 0]), right).happened, 'passed');
});
test('standing still decides nothing, however long; a reading it is unsure of is not used', () => {
  assert.equal(follow(Array(3000).fill([0, 0]), right, { noise: 4 }).happened, null);
  assert.equal(watchSighting(null, at(500, 0, { accuracy: 90 }), right).happened, null);
});
test('going back for it from past the corner is noticed', () => {
  const r = follow([...line([0, 0], [64, 0]), ...line([64, 0], [50, 80])], right);
  assert.deepEqual([r.happened, r.late], ['toward', true]);
});
test('turned toward, it stays through a detour, and is left when the player goes well away', () => {
  const chosen = { ...right, chosen: true };
  assert.equal(follow(line([40, 40], [40, -60]), chosen, { left: 150 }).happened, null);
  assert.equal(follow(line([40, 40], [40, -260]), chosen, { left: 150 }).happened, 'left');
});
test('at a fork, straight on is still keeping going, and the side street still leads there', () => {
  const fork = { ...at(110, 70), side: 'right', course: 0, angle: 32, from: 130, turn: { ...at(40, 0), bearing: 44 } };
  assert.equal(follow(line([0, 0], [300, 0]), fork).happened, 'passed');
  assert.equal(follow([...line([0, 0], [40, 0]), ...line([40, 0], [110, 70])], fork).happened, 'toward');
});
