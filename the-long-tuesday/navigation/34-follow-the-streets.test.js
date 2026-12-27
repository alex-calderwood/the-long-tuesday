import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters } from './10-measure-the-ground.js';
import { roadAhead, routeAlong, wander, metersFromPath } from './34-follow-the-streets.js';

const pos = { lat: 39.1, lon: -94.6 };
const at = (north, east) => ({ lat: pos.lat + north / 111195, lon: pos.lon + east / (111195 * Math.cos((pos.lat * Math.PI) / 180)) });
const road = (name, points) => ({ name, points: points.map(([n, e]) => { const p = at(n, e); return [p.lat, p.lon]; }) });
const main = road('Main Street', [[-200, 0], [0, 0], [100, 0], [200, 0]]), elm = road('Elm Street', [[0, -200], [0, 0], [0, 200]]), oak = road('Oak Street', [[100, 0], [100, 200]]);
const far = (path) => path.slice(1).reduce((t, p, i) => t + distanceMeters(path[i], p), 0);

test('the crossings ahead: how far, whether the street goes on, and what is a turn there', () => {
  const { crossings } = roadAhead(at(-50, 4), [main, elm, oak], 0);
  assert.deepEqual(crossings.map((c) => [Math.round(c.dist / 10) * 10, c.on, c.turns.map((t) => `${t.side} ${t.name}`).sort().join(', ')]), [[50, true, 'left Elm Street, right Elm Street'], [150, true, 'right Oak Street']]);
  assert.deepEqual(roadAhead(at(150, 0), [main, elm, oak], 180).crossings[0].turns.map((t) => t.side), ['left'], 'the other way round it is the other side');
});
test('a bend is no crossing, and where a street ends it does not go on', () => {
  const bend = road('Curve Road', [[-100, 0], [0, 0], [60, 60], [70, 200]]);
  assert.deepEqual(roadAhead(at(-50, 0), [bend], 0).crossings, []);
  assert.equal(roadAhead(at(50, 0), [road('Main Street', [[0, 0], [100, 0]]), road('Oak Street', [[100, -100], [100, 0], [100, 100]])], 0).crossings[0].on, false);
});
test('a rounded corner is still a turn; a few meters of street are not', () => {
  assert.equal(roadAhead(at(-50, 0), [main, road('Round Street', [[0, 0], [4, 3], [5, 10], [5, 100]])], 0).crossings[0].turns[0].side, 'right');
  assert.deepEqual(roadAhead(at(-50, 0), [main, road('Stub', [[0, 0], [0, 10]])], 0).crossings, []);
});
test('off every street, or crossing one, nothing is ahead', () => {
  assert.equal(roadAhead(at(-50, 60), [main, elm], 0), null);
  assert.equal(roadAhead(at(-50, 0), [main, elm], 90), null);
});
test('the way there keeps to the streets and is the short one', () => {
  const block = [main, elm, oak, road('East Street', [[0, 200], [100, 200]])], way = routeAlong(block, at(-50, 0), at(60, 210));
  assert.ok(Math.abs(far(way) - (50 + 200 + 60 + 10)) < 3, `${far(way)}`);
  for (const p of way.slice(0, -1)) assert.ok(block.some((s) => metersFromPath(p, s.points.map(([lat, lon]) => ({ lat, lon }))) < 1));
  assert.equal(routeAlong([main, road('Island', [[900, 900], [950, 900]])], at(0, 0), at(940, 900)), null);
  assert.equal(routeAlong([], at(0, 0), at(1, 1)), null);
});
test('wandering keeps to the streets, goes about the way it is asked, and turns around at the end of one', () => {
  assert.ok(wander([main, elm, oak], at(-150, 0), 0, 300).at(-1).lat > at(100, 0).lat);
  assert.ok(far(wander([main], at(0, 0), 0, 900)) >= 900);
  assert.equal(wander([], pos, 0), null);
});
