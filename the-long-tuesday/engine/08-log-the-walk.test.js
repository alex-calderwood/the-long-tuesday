import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyWalk, addEvent, walkOf, addReading } from './08-log-the-walk.js';

const home = { lat: 40.7308, lon: -73.9973 };
const at = (north, east, t, accuracy = 8) => ({ lat: home.lat + north / 111195, lon: home.lon + east / (111195 * Math.cos((home.lat * Math.PI) / 180)), t: t * 1000, accuracy });
const feed = (readings, from = emptyWalk()) => readings.reduce((w, r) => addReading(w, r, 0), from);
const kinds = (w) => w.events.map((e) => e.kind);
// n readings along a line, `step` meters and `every` seconds apart
const line = (n, step, every, from = 0, t0 = 0) => Array.from({ length: n }, (_, i) => at(from + (i + 1) * step, 0, t0 + (i + 1) * every));

test('an event is added to the session, and an older session without a walk reads as an empty one', () => {
  assert.deepEqual(walkOf({}), emptyWalk());
  const s = addEvent({ round: 1 }, { kind: 'passed', at: 5, key: 'a/1', place: 'food', name: 'Deli' });
  assert.deepEqual(s.walk.events, [{ kind: 'passed', at: 5, key: 'a/1', place: 'food', name: 'Deli' }]);
  assert.equal(s.round, 1);
});
test('standing still for two minutes is logged once; a wandering phone does not count as moving', () => {
  const still = (from, to) => Array.from({ length: (to - from) / 5 }, (_, i) => at((i % 2) * 6, 0, from + i * 5));
  assert.deepEqual(kinds(feed(still(0, 100))), []);
  const w = feed(still(0, 300));
  assert.deepEqual(kinds(w), ['stood']);
  assert.deepEqual(kinds(feed([...line(10, 7, 5, 0, 300), ...Array.from({ length: 30 }, (_, i) => at(70, 0, 355 + i * 5))], w)), ['stood', 'stood'], 'and again somewhere else');
});
test('coming back to where you were after walking 400 m or more is a loop, logged once for that loop', () => {
  const square = [];
  let t = 0;
  for (const [dn, de] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (let i = 1; i <= 20; i++) { const l = square.at(-1) || { n: 0, e: 0 }; square.push({ n: l.n + dn * 8, e: l.e + de * 8 }); }
  const w = feed([{ n: 0, e: 0 }, ...square].map((p) => at(p.n, p.e, (t += 5))));
  assert.deepEqual(kinds(w).filter((k) => k === 'looped'), ['looped']);
  assert.ok(!kinds(feed(line(100, 8, 5))).includes('looped'), 'a straight line is not a loop');
  assert.ok(!kinds(feed([...line(20, 8, 5), ...line(20, -8, 5, 160, 100)])).includes('looped'), 'out and back along the same street is short of 400 m');
});
test('going slowly and then fast is logged when the last 200 m are half again as fast as the 200 m before', () => {
  assert.ok(kinds(feed([...line(40, 6, 5), ...line(20, 15, 5, 240, 200)])).includes('sped up'));
  assert.ok(!kinds(feed(line(80, 6, 5))).includes('sped up'));
  assert.ok(!kinds(feed([...line(20, 15, 5), ...line(40, 6, 5, 300, 100)])).includes('sped up'), 'fast and then slowly is not it');
});
test('a reading the phone is unsure of is not used', () => {
  assert.deepEqual(feed([at(0, 0, 0, 200)]).path, []);
});
test('the path stays small', () => {
  assert.ok(feed(line(900, 30, 5)).path.length <= 600);
});
