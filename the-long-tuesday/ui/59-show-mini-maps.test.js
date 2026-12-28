import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeCard, directionCard } from './48-draw-the-parts.js';

const pos = { lat: 40, lon: -74 };
const place = { thing: 'here', kind: 'dest', lat: 40.001, lon: -73.999 };
const data = { streets: [{ points: [[39.95, -73.9995], [40.05, -73.9995]] }] };

test('a map goes beneath a place compass, with no space until it draws, and no map for a loose direction', () => {
  const html = placeCard({ i: 0, kind: 'dest', turn: 0, meters: 100, miniMap: true });
  assert.match(html, /class="dial"[\s\S]*<div class="mini-map" hidden><\/div>/);
  assert.doesNotMatch(directionCard({ turn: 0 }), /mini-map/);
});

test('a map has streets and distinct markers for you and the place, or nothing if the streets are missing', async () => {
  const { miniMap } = await import('./59-show-mini-maps.js');
  assert.equal(miniMap(pos, place, []), '');
  assert.equal(miniMap(pos, place, [{ points: [[0, 0], [0, 1]] }]), '');
  const html = miniMap(pos, place, data.streets);
  assert.match(html, /role="img"[\s\S]*class="roads" d="M[^"]+"[\s\S]*class="mini-you"[\s\S]*class="mini-place"/);
  assert.match(html, /<circle class="mini-you"[^>]+r="6"/);
  assert.match(html, /<rect class="mini-place"[^>]+width="12" height="12"/);
  assert.match(html, /<text class="mini-label"[^>]+>You<\/text>/);
  assert.doesNotMatch(html, /button|data-zoom/);
});

test('the map spans the measured card and shows streets beyond both markers', async () => {
  const { miniMap } = await import('./59-show-mini-maps.js');
  const size = { w: 350, h: 126 };
  const streets = [
    { points: [[39.999, -74.003], [40.002, -74.003]] },
    { points: [[39.999, -73.997], [40.002, -73.997]], mark: 'busy' },
  ];
  const html = miniMap(pos, place, streets, size);
  assert.match(html, /viewBox="0 0 350 126"/);
  assert.match(html, /class="roads" d="M[^"]+"/);
  assert.match(html, /class="roads busy" d="M[^"]+"/);
});

test('a card draws only when it becomes visible and reuses its snapshot after a redraw', async () => {
  const { watchMiniMaps } = await import('./59-show-mini-maps.js');
  let callback, watched, stopped = 0;
  class Observer {
    constructor(fn) { callback = fn; }
    observe(card) { watched = card; }
    unobserve() {}
    disconnect() { stopped++; }
  }
  const slot = { hidden: true, innerHTML: '', clientWidth: 350, clientHeight: 126 };
  const card = { isConnected: true, dataset: { way: '0' }, querySelector: () => slot };
  const app = { querySelectorAll: () => [{ parentElement: card }] }, cache = new Map();
  const nav = { pos, options: [place] };
  watchMiniMaps(app, () => nav, { streets: [] }, cache, Observer);
  assert.equal(watched, undefined);
  assert.equal(slot.hidden, true);
  const stop = watchMiniMaps(app, () => nav, data, cache, Observer);
  assert.equal(watched, card);
  callback([{ target: card, isIntersecting: false }]);
  assert.equal(cache.size, 0);
  callback([{ target: card, isIntersecting: true }]);
  assert.equal(slot.hidden, false);
  assert.equal(cache.size, 1);
  const html = slot.innerHTML;
  stop();
  assert.equal(stopped, 1);
  watchMiniMaps(app, () => ({ ...nav, pos: place }), data, cache, Observer);
  callback([{ target: card, isIntersecting: true }]);
  assert.equal(slot.innerHTML, html);
});
