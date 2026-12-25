import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitView, project, unproject, zoomView, panView, tilesFor, drawMap, MIN_SPAN, MAX_SPAN } from './50-draw-the-map.js';

const size = { w: 400, h: 400 };
const a = { lat: 40.7308, lon: -73.9973 }, b = { lat: 40.7398, lon: -73.9973 };

test('the view fits what it is given, and a single point gets a neighborhood', () => {
  const v = fitView([a, b], size);
  for (const p of [a, b]) { const [x, y] = project(v, size, p.lat, p.lon); assert.ok(x >= 0 && x <= 400 && y >= 0 && y <= 400, `${x},${y}`); }
  assert.equal(fitView([a], size).span, MIN_SPAN);
  assert.ok(fitView([a, { lat: 41.5, lon: -73 }], size).span <= MAX_SPAN);
});
test('project and unproject are each other\'s reverse; north is up', () => {
  const v = fitView([a], size);
  assert.ok(project(v, size, b.lat, b.lon)[1] < project(v, size, a.lat, a.lon)[1]);
  const p = unproject(v, size, 30, 70);
  const [x, y] = project(v, size, p.lat, p.lon);
  assert.ok(Math.abs(x - 30) < 1e-6 && Math.abs(y - 70) < 1e-6);
});
test('pan moves with the finger; zoom keeps the point under it, within limits', () => {
  const v = fitView([a], size);
  const [x, y] = project(panView(v, size, 10, 20), size, a.lat, a.lon);
  assert.ok(Math.abs(x - 210) < 0.01 && Math.abs(y - 220) < 0.01);
  const z = zoomView(v, size, 0.5, 100, 100);
  const p = unproject(v, size, 100, 100);
  const q = project(z, size, p.lat, p.lon);
  assert.ok(Math.abs(q[0] - 100) < 0.01 && Math.abs(q[1] - 100) < 0.01);
  assert.equal(zoomView(v, size, 1000, 0, 0).span, MAX_SPAN);
});
test('the tiles under the view, and no more than the widest view needs', () => {
  const keys = tilesFor(fitView([a], size), size);
  assert.ok(keys.includes('4073_-7400') && keys.length <= 9, keys.join(' '));
  assert.ok(tilesFor(zoomView(fitView([a], size), size, 1000, 200, 200), size).length <= 60);
});
test('the map draws the streets, the path, the places with their state in words, and the real places around', () => {
  const v = fitView([a], size);
  const svg = drawMap(v, size, { streets: [{ name: 'Test <Street>', points: [[a.lat, a.lon], [a.lat + 0.001, a.lon]] }], path: [a, { lat: a.lat + 0.001, lon: a.lon }], places: [{ ...a, status: 'glimpsed', name: 'X', key: 'one/1' }], around: [{ ...a, kind: 'green', name: 'A park' }] });
  assert.match(svg, /class="streets" d="M/);
  assert.match(svg, /id="path" d="M/);
  assert.match(svg, /data-place="0"[\s\S]*>glimpsed</);
  assert.match(svg, /data-around="0"/);
  assert.doesNotMatch(svg, /<Street>/);
  assert.doesNotMatch(drawMap(v, size, { streets: [], path: [], places: [], around: [] }), /id="path"/);
});
