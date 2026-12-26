import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placesHtml, placesMap, placeAt, toScreen, firstView, zoomed, moved, placeId, placesButton } from './49-draw-the-places.js';
import { tagColors, tag, steps, nearness, placeCard, TAG_COLORS } from './48-draw-the-parts.js';

const pos = { lat: 39.1, lon: -94.6 };
const size = { w: 360, h: 360 };
const place = (i, kind = 'food') => ({ kind, name: `Place ${i}`, lat: pos.lat + (i + 1) / 1000, lon: pos.lon, dist: (i + 1) * 111, bearing: 0 });
const count = (s, re) => (s.match(re) || []).length;

test('every place is in the list with its kind, name and distance, and a button that goes there', () => {
  const places = Array.from({ length: 250 }, (_, i) => place(i, i % 2 ? 'food' : 'green'));
  const html = placesHtml(places);
  assert.equal(count(html, /data-act="goHere"/g), 250);
  assert.match(html, /250 places you can go to\. /);
  assert.equal(count(html, /data-kind-pick="/g), 2, 'only the kinds that are here can be picked');
  assert.equal(new Set(places.map(placeId)).size, 250);
  assert.match(placesHtml([], true), /more on the way/);
});
test('names from the map are escaped', () => { assert.doesNotMatch(placesHtml([{ ...place(1), name: '<img src=x>' }]), /<img/); });
test('the button says how many there are, and when it is still looking', () => {
  assert.deepEqual([placesButton(300, false), placesButton(12, true), placesButton(0, true)], ['See all 300 places', 'See all 12 places so far', 'Finding more places']);
});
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
  const many = Array.from({ length: 100 }, (_, i) => ({ ...place(0), lon: pos.lon + i / 1e5, name: `P${i}` })), view = { x: 0, y: 0, across: 3000 };
  assert.equal(count(placesMap(many, [], pos, view, size), /class="dot"/g), 100);
  assert.equal(count(placesMap(many, [], pos, view, size, many[3]), /class="pin on"/g), 1);
  assert.equal(count(placesMap(many.slice(0, 5), [], pos, view, size), /class="pin"/g), 5);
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
  assert.deepEqual([nearness(1000, 1000), nearness(500, 1000), nearness(0, 1000), nearness(1500, 1000), nearness(5, undefined)], [0, 5, 10, 0, 0]);
});
test('a place card has the way, the distance and what waits, or no line for it when nothing is said', () => {
  const o = { i: 0, turn: 45, north: 0, distance: '500 ft', kind: 'food', label: 'Cafe', name: 'Joe <3', words: 'Someone is waiting', near: 3 };
  assert.match(placeCard(o), /--turn:45deg[\s\S]*id="dist-0">500 ft[\s\S]*Cafe[\s\S]*Joe &lt;3[\s\S]*Someone is waiting/);
  assert.doesNotMatch(placeCard({ ...o, words: '' }), /waits-here/);
});
