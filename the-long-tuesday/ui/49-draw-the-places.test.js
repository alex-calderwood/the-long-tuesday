import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placesMap, placeAt, toScreen, firstView, zoomed, moved, fromScreen } from './49-draw-the-places.js';
import { spotAt, spotHtml, pickMapHtml } from './58-pick-on-the-map.js';
import { tagColors, tag, steps, cropToDrawing, placeCard, TAG_COLORS } from './48-draw-the-parts.js';
import { barLength } from './44-draw-the-compass.js';

const pos = { lat: 39.1, lon: -94.6 };
const size = { w: 360, h: 360 };
const place = (i, kind = 'food') => ({ kind, name: `Place ${i}`, lat: pos.lat + (i + 1) / 1000, lon: pos.lon, dist: (i + 1) * 111, bearing: 0 });
const count = (s, re) => (s.match(re) || []).length;

test('a tap finds the nearest place within a fingertip, or none', () => {
  const places = [place(0), place(5)], view = { x: 0, y: 0, across: 2000 };
  const [x, y] = toScreen(view, size, pos, places[1]);
  assert.equal(placeAt(places, view, size, pos, x + 8, y - 8), places[1]);
  assert.equal(placeAt(places, view, size, pos, 5, 5), null);
});
test('north is up, dragging moves the ground with the finger, and zoom stops at both ends', () => {
  const view = { x: 0, y: 0, across: 2000 };
  assert.ok(toScreen(view, size, pos, place(1))[1] < 180);
  const [x, y] = toScreen(view, size, pos, place(1)), [x2, y2] = toScreen(moved(view, size, 30, 20), size, pos, place(1));
  assert.ok(Math.abs(x2 - x - 30) < 0.01 && Math.abs(y2 - y - 20) < 0.01);
  assert.equal(zoomed(view, 0.0001).across, 250); assert.equal(zoomed(view, 10000).across, 12000);
  assert.ok(firstView([]).across >= 500);
});
test('a few places are drawn as signs, many as dots, and the one tapped always as a sign', () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ ...place(0), lat: pos.lat + (Math.floor(i / 10) - 4.5) / 450, lon: pos.lon + ((i % 10) - 4.5) / 300, name: `P${i}` })), view = { x: 0, y: 0, across: 3000 };
  assert.equal(count(placesMap(many, [], pos, view, size), /class="dot"/g), 100);
  assert.equal(count(placesMap(many, [], pos, view, size, many[3]), /class="pin on"/g), 1);
  assert.equal(count(placesMap(many.slice(0, 5), [], pos, view, size), /class="pin"/g), 5);
  const heap = many.map((p) => ({ ...p, lat: pos.lat, lon: pos.lon }));
  assert.equal(count(placesMap(heap, [], pos, view, size), /class="dot"/g), 1, 'where there is no room for all of them, one');
});

test('each tag has one color, the same everywhere, and no two share one until the colors run out', () => {
  const words = ['slop', 'draft', 'funny', 'sad', 'done', 'night', 'cat'];
  const colors = tagColors([...words, 'slop']);
  assert.equal(new Set(colors.values()).size, words.length);
  assert.deepEqual([...colors], [...tagColors([...words].reverse())]);
  assert.equal(tag('slop', colors), `<span class="tag" data-color="${colors.get('slop')}">slop</span>`);
  for (const c of tagColors(Array.from({ length: 40 }, (_, i) => `t${i}`)).values()) assert.ok(c >= 0 && c < TAG_COLORS);
  assert.doesNotMatch(tag('<b>', colors), /<b>/);
});
test('progress squares: as many solid as are done, and long ones are scaled to fit', () => {
  assert.equal(count(steps(2, 5), /class="done"/g), 2); assert.equal(count(steps(2, 5), /<i/g), 5);
  assert.equal(count(steps(20, 40), /<i/g), 12); assert.equal(count(steps(20, 40), /class="done"/g), 6);
});
test('a drawing that stands alone is cut down to its lines', () => {
  const svg = (box) => ({ at: '0 0 64 64', getBBox: () => box, setAttribute(k, v) { if (k === 'viewBox') this.at = v; } });
  const a = svg({ x: 6, y: 20, width: 52, height: 30.04 }); cropToDrawing(a); assert.equal(a.at, '4 18 56 34');
  const none = svg({ x: 0, y: 0, width: 0, height: 0 }); cropToDrawing(none); assert.equal(none.at, '0 0 64 64', 'a page that is not shown has no sizes');
});
test('how far a place is: a bar that only shortens on the way there, on one scale for every place, with the number beside it', () => {
  const lengths = [9000, 8000, 1600, 800, 270, 100, 50, 10, 0].map(barLength);
  assert.deepEqual(lengths.slice(0, 2), [100, 100]); assert.equal(lengths.at(-1), 0);
  for (let i = 2; i < lengths.length; i++) assert.ok(lengths[i] < lengths[i - 1], `${lengths}`);
  const html = placeCard({ i: 2, turn: 0, distance: '900 ft', meters: 274, kind: 'food', label: 'Cafe', name: 'Joe', words: '' });
  assert.match(html, new RegExp(`id="dist-2">900 ft<[\\s\\S]*id="length-2" style="width:${barLength(274)}%"`));
  assert.doesNotMatch(placeCard({ i: 'loose', turn: 0, distance: 'North', name: '', label: '' }), /length-/, 'a direction has no distance');
});
test('a place card has the way, the distance and what waits, or no line for it when nothing is said', () => {
  const o = { i: 0, turn: 45, north: 0, distance: '500 ft', kind: 'food', label: 'Cafe', name: 'Joe <3', words: 'Someone is waiting', meters: 150 };
  assert.match(placeCard(o), /class="promise">Someone is waiting<[\s\S]*class="arrow"[^>]*rotate\(45\.0[\s\S]*>Cafe, Joe &lt;3<[\s\S]*id="dist-0">500 ft[\s\S]*id="length-0"/);
  assert.match(placeCard({ ...o, words: '' }), /class="promise">Joe &lt;3<[\s\S]*>Cafe</, 'with nothing waiting there, the place is the headline');
  assert.match(placeCard({ ...o, words: '', kind: 'dest', label: 'To', name: 'Home' }), /class="promise">To Home</);
  assert.match(placeCard({ ...o, label: 'Corner', name: 'Elm & Pine' }), />Corner of Elm &amp; Pine</);
  assert.match(placeCard({ ...o, icon: '<svg id="mine"/>' }), /class="drawing"><svg id="mine"\/>/, 'the drawing of what waits there comes first');
  assert.match(placeCard({ ...o, words: '', icon: '' }), /class="drawing"><span class="kind-sign"/, 'or the kind of place');
});
test('a tap on the map picks the ground under the finger, named for its place, its street, or neither', () => {
  const view = { x: 120, y: -80, across: 1500 };
  for (const p of [place(0), { lat: 39.09, lon: -94.61 }]) { const back = fromScreen(view, size, pos, ...toScreen(view, size, pos, p)); assert.ok(Math.abs(back.lat - p.lat) < 1e-9 && Math.abs(back.lon - p.lon) < 1e-9); }
  const data = { streets: [{ name: 'Elm Street', points: [[39.1, -94.61], [39.1, -94.59]] }], corners: [], places: [] };
  assert.equal(spotAt(pos, place(3), data).name, 'Place 3');
  assert.deepEqual(spotAt(pos, null, data), { name: 'Elm Street', lat: pos.lat, lon: pos.lon, kind: 'dest' });
  assert.equal(spotAt({ lat: 39.2, lon: -94.6 }, null, data).name, 'Selected location');
  assert.match(spotHtml({ ...place(1), name: '<b>' }, pos), /class="place-name">&lt;b&gt;</);
});

test('the places already chosen are on the map you pick from: a disc for a stop, a square for the destination', () => {
  const marks = [{ lat: pos.lat + 0.001, lon: pos.lon, kind: 'stop', n: 3 }, { lat: pos.lat, lon: pos.lon + 0.001, kind: 'dest' }];
  const html = placesMap([], [], pos, { x: 0, y: 0, across: 1000 }, { w: 400, h: 400 }, null, marks);
  assert.match(html, /<circle class="trip-mark"[^>]*r="\d+"/);
  assert.match(html, />3<\/text>/);
  assert.match(html, /<rect class="trip-mark"/);
  assert.match(pickMapHtml(true, false), /<h1>Choose a place<\/h1>[\s\S]*Add to the route/);
  assert.match(pickMapHtml(true, true), /<h1>Choose a start<\/h1>/);
});
