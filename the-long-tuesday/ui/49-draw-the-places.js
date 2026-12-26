// The screen with every place in reach: a map to tap and a list to look through. Pure. What moves the map is in 57-move-the-places-map.js.
import { esc, kindSign, kindPicture } from './48-draw-the-parts.js';
import { formatDistance } from '../navigation/10-measure-the-ground.js';
import { placeLabel } from '../navigation/30-pick-the-targets.js';

export const KIND_GROUP = { food: 'Food and shops', green: 'Outdoors', water: 'Water', transit: 'Transit', civic: 'Public places', art: 'Art and history', books: 'Libraries', faith: 'Worship', square: 'Squares', corner: 'Corners and roads' };
export const placeId = (o) => `${o.kind}@${o.lat.toFixed(5)},${o.lon.toFixed(5)}`;
export const placesButton = (n, loading) => (n ? `See all ${n} places${loading ? ' so far' : ''}` : loading ? 'Finding more places' : 'See the map');

const pointer = (o) => `<svg class="pointer" viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${Math.round(o.bearing)} 12 12)" d="M12 2L20 20L12 16L4 20Z"/></svg>`;
const row = (o) => `<li data-kind="${esc(o.kind)}" data-words="${esc(`${o.name} ${placeLabel(o)}`.toLowerCase())}"><button class="place-row" data-act="goHere" data-place="${esc(placeId(o))}">${kindSign(o.kind)}<span class="place-name">${esc(o.name)}<small>${esc(placeLabel(o))}</small></span><span class="place-far">${formatDistance(o.dist)}${pointer(o)}</span></button></li>`;

export function placesHtml(places, loading = false) {
  const kinds = Object.keys(KIND_GROUP).filter((k) => places.some((p) => p.kind === k));
  return `<h1>Places</h1>
<p id="places-count">${places.length} places you can go to${loading ? ', and more on the way' : ''}. Tap one on the map or in the list.</p>
<div class="places-map"><svg id="places-map" aria-label="Map of the places around you"></svg><div class="places-zoom"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button></div></div>
<div id="place-tapped" aria-live="polite"></div>
<input type="search" id="places-q" aria-label="Find a place by name" placeholder="Find by name" autocomplete="off">
<div class="kind-picks">${kinds.map((k) => `<button data-kind-pick="${k}" aria-pressed="false">${kindPicture(k)}${KIND_GROUP[k]}</button>`).join('')}</div>
<ol class="place-list">${places.map(row).join('')}</ol>
<p id="places-none" hidden>No place matches.</p>
<div class="row"><button class="primary" data-act="backToWalk">Back</button></div>`;
}
export const tappedHtml = (o) => `<div class="tapped-place">${kindSign(o.kind)}<span class="place-name">${esc(o.name)}<small>${esc(placeLabel(o))}, ${formatDistance(o.dist)}</small></span><button class="primary" data-act="goHere" data-place="${esc(placeId(o))}">Go here</button></div>`;

// ---- the map ----
// view: { x, y, across }: its middle in meters east and north of you, and the meters across it.
const NEAREST = 40; // the first view holds about this many
export const firstView = (places) => ({ x: 0, y: 0, across: Math.max(500, Math.min(6000, 2.2 * (places[Math.min(NEAREST, places.length) - 1] || { dist: 500 }).dist)) });
const meters = (pos, p) => [(p.lon - pos.lon) * 111320 * Math.cos((pos.lat * Math.PI) / 180), (p.lat - pos.lat) * 110574];
export const toScreen = (view, size, pos, p) => { const k = size.w / view.across, [x, y] = meters(pos, p); return [size.w / 2 + (x - view.x) * k, size.h / 2 - (y - view.y) * k]; };
export const zoomed = (view, factor) => ({ ...view, across: Math.max(250, Math.min(12000, view.across * factor)) });
export const moved = (view, size, dx, dy) => ({ ...view, x: view.x - (dx * view.across) / size.w, y: view.y + (dy * view.across) / size.w });
// The place nearest a tap, within a fingertip.
export function placeAt(places, view, size, pos, x, y, reach = 26) {
  let best = null, least = reach;
  for (const p of places) { const [px, py] = toScreen(view, size, pos, p); const d = Math.hypot(px - x, py - y); if (d < least) { least = d; best = p; } }
  return best;
}
export function placesMap(places, streets, pos, view, size, chosen = null) {
  const at = (p) => toScreen(view, size, pos, p).map((n) => Number(n.toFixed(1)));
  const inside = ([x, y]) => x > -20 && y > -20 && x < size.w + 20 && y < size.h + 20;
  const roads = streets.map((s) => s.points.map(([lat, lon]) => at({ lat, lon }))).filter((l) => l.some(inside)).map((l) => l.map((p, i) => `${i ? 'L' : 'M'}${p.join(' ')}`).join('')).join('');
  const seen = places.map((p) => [p, at(p)]).filter(([, xy]) => inside(xy));
  const signs = seen.length <= 45; // few enough on screen to draw each one's picture
  const pin = ([p, [x, y]]) => {
    const on = chosen && placeId(p) === placeId(chosen);
    return on || signs ? `<g class="pin${on ? ' on' : ''}" transform="translate(${x} ${y})"><path d="M-11 -30H11V-8H5L0 0L-5 -8H-11Z"/><g transform="translate(-8 -27) scale(.667)">${kindPicture(p.kind).replace(/<\/?svg[^>]*>/g, '')}</g></g>` : `<rect class="dot" x="${x - 4}" y="${y - 4}" width="8" height="8"/>`;
  };
  const order = seen.filter(([p]) => !(chosen && placeId(p) === placeId(chosen))).concat(seen.filter(([p]) => chosen && placeId(p) === placeId(chosen)));
  const [mx, my] = at(pos);
  return `<path class="roads" d="${roads}"/>${order.map(pin).join('')}<g class="you-here" transform="translate(${mx} ${my})"><circle r="10"/><circle class="in" r="4"/></g>`;
}
