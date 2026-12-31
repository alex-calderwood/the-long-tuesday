import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetLines, headedFor, mapShows, arrowLength, arrowShape, makeTiltMap, project, fitView, spread, mapHeight, AROUND, REDRAW_METERS } from './59-show-mini-maps.js';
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
const stopWay = { thing: '@stop', kind: 'stop', n: 1, no: 1, lat: 40.001, lon: -74, bearing: 0, dist: 111, later: [{ lat: 40.002, lon: -74, kind: 'stop', n: 2 }, { lat: 40.001, lon: -73.999, kind: 'dest' }, { lat: 40.05, lon: -74, kind: 'stop' }] };
const waiting = (no, north, east) => ({ thing: `a/${no}`, kind: 'food', waiting: true, no, lat: pos.lat + north / 111195, lon: pos.lon + east / 85180, bearing: (Math.atan2(east, north) * 180) / Math.PI, dist: Math.hypot(north, east) });
const count = (h, re) => (h.match(re) || []).length;
const R = 16, apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
test('the arrow goes to the next stop, and to a place you turned toward before it, never to one that waits', () => {
  const seen = { thing: 'hub/1', lat: 40, lon: -73.99, bearing: 90, chosen: true };
  assert.equal(headedFor({ options: [stopWay, waiting(2, 100, 0)], loose: null }), stopWay);
  assert.equal(headedFor({ options: [stopWay, seen], loose: null }), seen);
  assert.equal(headedFor({ options: [stopWay, { ...seen, chosen: false }], loose: null }), stopWay);
  const loose = { bearing: 0 };
  assert.equal(headedFor({ options: [waiting(2, 100, 0)], loose }), loose);
});
test('the ground is seen so that everything within the distance shows, at every heading, also behind you', () => {
  for (const [W, H] of [[390, 320], [320, 320], [390, 600], [1280, 320]]) for (const far of [100, 250, 420, 600]) {
    const view = fitView(far, W, H);
    for (let heading = 0; heading < 360; heading += 15) for (let b = 0; b < 360; b += 15) {
      const at = project(far * Math.sin((b * Math.PI) / 180), far * Math.cos((b * Math.PI) / 180), { ...view, W, H, spin: -heading });
      assert.ok(at.x >= R - 1 && at.x <= W - R + 1 && at.y >= R - 1 && at.y <= H - R + 1, `${W}x${H} ${far}m ${heading} ${b}: ${at.x.toFixed(0)},${at.y.toFixed(0)}`);
    }
  }
});
test('the point you are at is where the eye looks, ahead is up and behind is down', () => {
  const view = { ...fitView(300, 390, 320), W: 390, H: 320, spin: 0 };
  assert.deepEqual(project(0, 0, view), { x: 195, y: view.me });
  assert.ok(project(0, 100, view).y < view.me && project(0, -100, view).y > view.me && project(100, 0, view).x > 195);
});
test('no mark covers another or you, and one outside is held at the edge in its true direction', () => {
  const me = { x: 195, y: 200 };
  const got = spread([{ x: 195, y: 200 }, { x: 250, y: 100 }, { x: 251, y: 101 }, { x: 252, y: 100 }, { x: 195, y: -900 }, { x: 2000, y: 200 }], me, 390, 320);
  for (const [i, a] of got.entries()) {
    assert.ok(a.x >= R && a.x <= 390 - R && a.y >= R && a.y <= 320 - R, `${i} inside`);
    assert.ok(apart(a, me) >= R + 11.9, `${i} clear of you: ${apart(a, me)}`);
    for (const b of got.slice(i + 1)) assert.ok(apart(a, b) >= 2 * R - 0.1, `${apart(a, b)}`);
  }
  assert.ok(Math.abs(got[4].x - 195) < 1 && got[4].y < 30, 'straight ahead stays straight ahead');
  assert.ok(got[5].x > 350 && Math.abs(got[5].y - 200) < 1);
  assert.deepEqual(spread([{ x: 100, y: 100 }], me, 390, 320), [{ x: 100, y: 100 }], 'nothing moves that need not');
});
const pins = (html) => [...html.matchAll(/<g class="pin pin-(\w+)" data-no="(\d*)" transform="translate\(([-\d.]+) ([-\d.]+)\)">/g)].map((m) => ({ type: m[1], no: m[2], x: Number(m[3]), y: Number(m[4]) }));
test('every option has its mark with its number; stops further on are small and have none', () => {
  const map = makeTiltMap(fake()), slot = { hidden: true, appendChild() {} };
  const nav = { pos, heading: 0, options: [stopWay, waiting(2, -200, 0), waiting(3, 0, 250)], loose: null };
  map.show(slot, nav, streets, { still: true });
  const got = pins(map.pins.innerHTML);
  assert.deepEqual(got.filter((p) => p.no).map((p) => p.type + p.no).sort(), ['next1', 'waiting2', 'waiting3']);
  assert.deepEqual(got.filter((p) => !p.no).map((p) => p.type).sort(), ['laterdest', 'laterstop'], 'the far stop is left out');
  const by = (no) => got.find((p) => p.no === no);
  assert.ok(by('2').y > by('1').y, 'behind you is below');
  map.show(slot, { ...nav, heading: 180 }, streets, { still: true });
  const turned = pins(map.pins.innerHTML);
  assert.ok(turned.find((p) => p.no === '2').y < turned.find((p) => p.no === '1').y, 'turned round, it is ahead');
  map.show(slot, { ...nav, options: [{ ...dest, no: 1 }] }, streets, { still: true });
  assert.deepEqual(pins(map.pins.innerHTML).map((p) => p.type + p.no), ['dest1']);
  map.show(slot, { ...nav, options: [waiting(1, 100, 0)] }, streets, { still: true });
  assert.equal(slot.hidden, false, 'with only places waiting there is a map too');
});
test('the map takes what is left above the bar at the top of the page, and never less than it needs', () => {
  assert.equal(mapHeight({ view: 844, top: 240, bar: 60 }), 544);
  assert.equal(mapHeight({ view: 844, top: 500, bar: 60 }), 320);
  assert.equal(mapHeight({ view: 844, top: 240, bar: 60, opening: true }), 256, 'under it the opening starts');
  assert.equal(mapHeight({ view: 568, top: 400, bar: 60, strip: 200 }), 256);
});
