import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetLines, headedFor, mapShows, arrowLength, arrowShape, makeTiltMap, AROUND, REDRAW_METERS } from './59-show-mini-maps.js';
import { turnFor, northFor } from './50-draw-the-screens.js';
import { dial } from './44-draw-the-compass.js';

const pos = { lat: 40, lon: -74 };
const streets = [{ points: [[39.999, -74], [40.001, -74]] }, { points: [[40, -74.001], [40, -73.999]], mark: 'busy' }];
const DEST = '@destination';
const dest = { thing: DEST, lat: 40.001, lon: -73.999, bearing: 37, dist: 140 };

test('the streets within reach are drawn north up around a point, busy ones apart; none near, nothing', () => {
  const l = streetLines(pos, streets);
  assert.match(l.roads, new RegExp(`^M${AROUND} [\\d.]+L${AROUND} [\\d.]+$`), 'the north-south street runs down the middle');
  assert.match(l.busy, new RegExp(`^M[\\d.]+ ${AROUND}L[\\d.]+ ${AROUND}$`));
  assert.equal(streetLines(pos, []), null);
  assert.equal(streetLines(pos, [{ points: [[41, -74], [41.01, -74]] }]), null);
});

test('the arrow goes to the place you turned toward, else the destination, else the loose direction', () => {
  const seen = { thing: 'hub/1', lat: 40, lon: -73.99, bearing: 90, chosen: true }, loose = { bearing: 180 };
  assert.equal(headedFor({ options: [dest, seen], loose }), seen);
  assert.equal(headedFor({ options: [dest], loose }), dest);
  assert.equal(headedFor({ options: [dest, { ...seen, chosen: false }], loose }), dest);
  assert.equal(headedFor({ options: [], loose }), loose);
  assert.equal(headedFor({ options: [], loose: null }), null);
});

test('the map and the compass come from the same numbers: north, and the bearing less the heading', () => {
  for (const heading of [null, 0, 45, 90, 180, 270, 350]) {
    const nav = { pos, heading, options: [dest], loose: null }, m = mapShows(nav);
    const html = dial(turnFor(dest, heading), northFor(heading));
    const [north, turn] = html.match(/data-north="([-\d.]+)" data-turn="([-\d.]+)"/).slice(1).map(Number);
    const near = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180) < 0.11;
    assert.ok(near(m.spin, north), `north at ${heading}: ${m.spin} ${north}`);
    assert.ok(near(m.bearing + m.spin, turn), `arrow at ${heading}`);
    assert.ok(near(turn, dest.bearing - (heading || 0)));
  }
});

test('the arrow is one solid shape from just ahead of you, shorter the more it points behind you, so that it stays in view', () => {
  assert.ok(arrowLength(0) > arrowLength(90) && arrowLength(90) > arrowLength(180));
  assert.equal(arrowLength(-90), arrowLength(90));
  assert.match(arrowShape(150), /^M-?\d+ -\d+V-\d+H-\d+L0 -150L\d+ -\d+H\d+V-\d+Z$/);
});

// Enough of a page to hold the map.
const fake = () => {
  const el = (cls = '') => {
    const parts = new Map();
    return { className: cls, hidden: false, style: {}, attrs: {}, html: '', isConnected: true, set innerHTML(h) { this.html = h; }, get innerHTML() { return this.html; }, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.child = c; }, querySelector(s) { if (!parts.has(s)) parts.set(s, el(s)); return parts.get(s); } };
  };
  return { createElement: () => el() };
};
const spin = (m) => Number(m.plane.style.transform.match(/rotateZ\(([-\d.]+)deg/)[1]);
const slide = (m) => m.ground.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px/).slice(1).map(Number);

test('no streets, no map at all; with them it shows, turns the short way, and redraws only after 15 m or new streets', () => {
  const map = makeTiltMap(fake()), slot = { hidden: true, appendChild() {} };
  const nav = { pos, heading: 350, options: [dest], loose: null };
  map.show(slot, nav, [], { still: true });
  assert.equal(slot.hidden, true);
  map.show(slot, nav, streets, { still: true });
  assert.equal(slot.hidden, false);
  assert.equal(spin(map), 10, 'north is 10 degrees to the right of ahead');
  const drawn = map.drawings;
  map.show(slot, { ...nav, heading: 10 }, streets, { still: true });
  assert.equal(spin(map), -10, 'the short way, through 0');
  map.show(slot, { ...nav, pos: { lat: pos.lat + 0.00009, lon: pos.lon } }, streets, { still: true }); // about 10 m north
  assert.equal(map.drawings, drawn);
  assert.ok(slide(map)[1] > 0, 'the streets slide down as you go north');
  map.show(slot, { ...nav, pos: { lat: pos.lat + 0.0002, lon: pos.lon } }, streets, { still: true }); // about 22 m
  assert.equal(map.drawings, drawn + 1);
  assert.deepEqual(slide(map).map(Math.abs), [0, 0]);
  map.show(slot, { ...nav, pos: { lat: pos.lat + 0.0002, lon: pos.lon } }, [...streets], { still: true });
  assert.equal(map.drawings, drawn + 2, 'new map data');
  assert.ok(REDRAW_METERS >= 10 && REDRAW_METERS <= 20);
});
test('the destination has its square when it is near enough, and a loose direction has none', () => {
  const map = makeTiltMap(fake()), slot = { hidden: true, appendChild() {} };
  map.show(slot, { pos, heading: 0, options: [dest], loose: null }, streets, { still: true });
  assert.equal(map.place.attrs.visibility, 'visible');
  map.show(slot, { pos, heading: 0, options: [{ ...dest, lat: 40.05 }], loose: null }, streets, { still: true });
  assert.equal(map.place.attrs.visibility, 'hidden');
  map.show(slot, { pos, heading: 0, options: [], loose: { lat: 40.001, lon: -74, bearing: 0 } }, streets, { still: true });
  assert.equal(map.place.attrs.visibility, 'hidden');
});

const stopWay = { thing: '@stop', kind: 'stop', n: 1, lat: 40.001, lon: -74, bearing: 0, dist: 111, later: [{ lat: 40.002, lon: -74, kind: 'stop', n: 2 }, { lat: 40.001, lon: -73.999, kind: 'dest' }, { lat: 40.05, lon: -74, kind: 'stop' }] };
const count = (h, re) => (h.match(re) || []).length;
test('the arrow goes to the next stop, and to a place you turned toward before it', () => {
  const seen = { thing: 'hub/1', lat: 40, lon: -73.99, bearing: 90, chosen: true };
  assert.equal(headedFor({ options: [stopWay], loose: null }), stopWay);
  assert.equal(headedFor({ options: [stopWay, seen], loose: null }), seen);
  assert.equal(headedFor({ options: [stopWay, { ...seen, chosen: false }], loose: null }), stopWay);
});
test('every stop still ahead that is near enough has a disc, the destination its square', () => {
  const map = makeTiltMap(fake()), slot = { hidden: true, appendChild() {} };
  map.show(slot, { pos, heading: 0, options: [stopWay], loose: null }, streets, { still: true });
  assert.deepEqual([count(map.marks.innerHTML, /<circle/g), count(map.marks.innerHTML, /<rect/g)], [2, 1], 'two discs, one square; the far stop is left out');
  assert.match(map.marks.innerHTML, />1<\/text>[\s\S]*>2<\/text>/);
  assert.equal(map.place.attrs.visibility, 'hidden', 'the next place is one of the marks');
  map.show(slot, { pos, heading: 0, options: [dest], loose: null }, streets, { still: true });
  assert.equal(map.marks.innerHTML, '');
  assert.equal(map.place.attrs.visibility, 'visible');
});
