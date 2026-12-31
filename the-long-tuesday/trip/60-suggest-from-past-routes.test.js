import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRoute, readRoutes, ranked, suggest, MOST_ROUTES } from './60-suggest-from-past-routes.js';

// A place by its letter, each about 500 m from the next.
const at = (name, i = name.charCodeAt(0) - 65) => ({ name, lat: 40 + i * 0.0045, lon: -74, kind: 'food' });
const walk = (letters) => [...letters].map((c) => at(c));
const times = (n, letters) => Array.from({ length: n }, () => walk(letters));
const names = (list) => list.map((c) => c.places.map((p) => p.name).join(''));

test('one route only is offered whole, and none of its pieces', () => {
  assert.deepEqual(names(ranked([walk('ABC')])), ['ABC']);
});
test('the same route twenty times gives the whole chain, not its pieces', () => {
  assert.deepEqual(names(ranked(times(20, 'ABCD'))), ['ABCD']);
});
test('a chain is at most five places: a longer route gives its runs of five', () => {
  assert.deepEqual(names(ranked([walk('ABCDEFG')])).sort(), ['ABCDE', 'BCDEF', 'CDEFG']);
});
// Lengths are compared by how far each chain is above the average of its own length.
test('a place walked five times wins over a pair and a triple walked three times, where places are mostly walked once', () => {
  const routes = [...times(5, 'X'), ...times(3, 'PQ'), ...times(3, 'RST'), ...[...'ABCDEFGHIJ'].map((c) => walk(c))];
  assert.deepEqual(names(ranked(routes)).slice(0, 3), ['X', 'RST', 'PQ']);
});
test('a pair walked three times wins over a place walked five times, where many places are walked as often', () => {
  const routes = [...times(5, 'X'), ...times(5, 'Y'), ...times(5, 'Z'), ...times(5, 'V'), ...times(5, 'W'), ...times(3, 'PQ'), walk('AB'), walk('CD'), walk('EF')];
  assert.equal(names(ranked(routes))[0], 'PQ');
});
test('a triple walked three times wins over a place walked five times, where many places are walked as often', () => {
  const routes = [...times(5, 'X'), ...times(5, 'Y'), ...times(5, 'Z'), ...times(5, 'V'), ...times(5, 'W'), ...times(5, 'U'), ...times(5, 'O'), ...times(5, 'M'), ...times(3, 'RST'), walk('ABC'), walk('DEF'), walk('GHI')];
  assert.equal(names(ranked(routes))[0], 'RST');
});
test('a piece walked much more often than the chain it is in stays', () => {
  assert.deepEqual(names(ranked([...times(5, 'AB'), walk('ABC')])).includes('AB'), true);
});
test('ties: the longer first, then the more recent', () => {
  assert.deepEqual(names(ranked([walk('AB'), walk('CDE'), walk('FG')])), ['CDE', 'FG', 'AB']);
});
test('the same place is the same name within 40 m', () => {
  const near = { ...at('A'), lat: at('A').lat + 0.0002 }, far = { ...at('A'), lat: at('A').lat + 0.002 };
  assert.equal(ranked([[at('A')], [near]]).length, 1);
  assert.equal(ranked([[at('A')], [far]]).length, 2);
});

test('a full history is ranked quickly enough to do as each letter is typed', () => {
  const routes = Array.from({ length: MOST_ROUTES }, (_, r) => Array.from({ length: 10 }, (_, i) => at(`P${r}-${i}`, i)));
  const t = performance.now();
  ranked(routes);
  assert.ok(performance.now() - t < 400, String(performance.now() - t));
});

const places = (routes, o = {}) => names(suggest(routes, { places: [], here: at('A'), query: '', ...o }));
test('with nothing typed the best four; typing keeps those where a place’s name matches', () => {
  const routes = [walk('AB'), walk('CD'), walk('EF'), walk('GH'), walk('IJ')];
  assert.equal(places(routes).length, 4);
  assert.deepEqual(places(routes, { query: ' b ' }), ['AB']);
  assert.deepEqual(places(routes, { query: 'zz' }), []);
});
test('left out: a place already in the route, a start too far off, and more places than a route holds', () => {
  const routes = [walk('AB'), walk('CD')];
  assert.deepEqual(places(routes, { places: [at('B')] }), ['CD']);
  assert.deepEqual(places(routes, { here: { lat: 41, lon: -74 } }), []);
  assert.deepEqual(places(routes, { here: { lat: 41, lon: -74 }, places: [at('E')] }), ['CD', 'AB'], 'measured from the route’s last place');
  assert.deepEqual(places(routes, { here: null }), ['CD', 'AB'], 'nowhere to measure from');
  const near = (letters) => [...letters].map((c, i) => at(c, 3 + i % 8)), eight = near('KLMNOPQR'), nine = near('KLMNOPQRS');
  assert.deepEqual(places([walk('AB')], { places: eight }), ['AB'], 'ten is allowed');
  assert.deepEqual(places([walk('AB')], { places: nine }), [], 'eleven is not');
});

test('a walk’s places are added, the newest hundred kept, and only name, position and kind', () => {
  let saved = addRoute(null, [{ ...at('A'), label: 'Cafe', home: true }]);
  assert.deepEqual(saved, { v: 1, routes: [[{ name: 'A', lat: 40, lon: -74, kind: 'food' }]] });
  assert.equal(addRoute(saved, []), saved, 'a walk with no places adds nothing');
  for (let i = 0; i < 120; i++) saved = addRoute(saved, [{ ...at('B'), name: `B${i}` }]);
  assert.equal(saved.routes.length, MOST_ROUTES);
  assert.equal(saved.routes.at(-1)[0].name, 'B119');
});
test('history that is empty, broken or from another version is no history, or what of it is good', () => {
  for (const bad of [null, 7, 'x', [], {}, { v: 2, routes: [walk('A')] }, { v: 1, routes: 'x' }]) assert.deepEqual(readRoutes(bad), []);
  assert.deepEqual(names(ranked(readRoutes({ v: 1, routes: [null, 'x', [], [null, { name: 'A' }, at('B')]] }))), ['B']);
});
