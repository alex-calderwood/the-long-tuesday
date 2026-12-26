// The map of /admin, drawn from the game's own tiles as SVG. Pure: no page, no network.
// A view is { lat, lon, span }: its middle, and the meters across the longer side of the drawing.
import { CELL } from '../navigation/20-read-the-tiles.js';
import { esc, kindPicture } from '../ui/48-draw-the-parts.js';

export const MIN_SPAN = 600;
export const MAX_SPAN = 6000;
const MAX_TILES = 60;
const clamp = (x) => Math.min(MAX_SPAN, Math.max(MIN_SPAN, x));
const LAT_METERS = 110574;
const lonMeters = (lat) => 111320 * Math.cos((lat * Math.PI) / 180);
const scale = (v, size) => Math.max(size.w, size.h) / v.span; // pixels per meter

export const project = (v, size, lat, lon) => [size.w / 2 + (lon - v.lon) * lonMeters(v.lat) * scale(v, size), size.h / 2 - (lat - v.lat) * LAT_METERS * scale(v, size)];
export const unproject = (v, size, x, y) => ({ lat: v.lat - (y - size.h / 2) / scale(v, size) / LAT_METERS, lon: v.lon + (x - size.w / 2) / scale(v, size) / lonMeters(v.lat) });

export function fitView(points, size) {
  const lats = points.map((p) => p.lat), lons = points.map((p) => p.lon);
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2, lon = (Math.min(...lons) + Math.max(...lons)) / 2;
  const x = (Math.max(...lons) - Math.min(...lons)) * lonMeters(lat), y = (Math.max(...lats) - Math.min(...lats)) * LAT_METERS;
  return { lat, lon, span: clamp(1.3 * Math.max(x / size.w, y / size.h) * Math.max(size.w, size.h)) };
}
export const panView = (v, size, dx, dy) => ({ ...unproject(v, size, size.w / 2 - dx, size.h / 2 - dy), span: v.span });
// factor under 1 comes closer. The ground under (x, y) stays under it.
export function zoomView(v, size, factor, x, y) {
  const at = unproject(v, size, x, y);
  const next = { ...v, span: clamp(v.span * factor) };
  const [nx, ny] = project(next, size, at.lat, at.lon);
  return panView(next, size, x - nx, y - ny);
}

export function tilesFor(v, size) {
  const nw = unproject(v, size, 0, 0), se = unproject(v, size, size.w, size.h);
  const cell = (x) => Math.floor(x / CELL + 1e-9);
  const keys = [];
  for (let y = cell(se.lat); y <= cell(nw.lat); y++) for (let x = cell(nw.lon); x <= cell(se.lon); x++) keys.push(`${y}_${x}`);
  return keys.slice(0, MAX_TILES);
}

// Each state has its own shape as well as its word.
const SHAPE = {
  played: '<circle r="7" class="solid"/>',
  glimpsed: '<circle r="7" class="ring"/><circle r="2.5" class="solid"/>',
  passed: '<circle r="7" class="ring"/><path class="ring" d="M-5 5L5 -5"/>',
  waiting: '<circle r="7" class="ring not-yet"/>',
};

// A place before any walk: a small sign with the picture of its kind.
const PIN = (kind) => `<g class="place-pin"><path class="plate" d="M-9 -9H9V9H-9Z"/><g transform="translate(-6.5 -6.5) scale(.54)">${kindPicture(kind).replace(/<\/?svg[^>]*>/g, '')}</g></g>`;

// Where each label goes, from its place: above it and inside the map, or the nearest line above or below that no earlier label takes.
function placeLabels(spots, width) {
  const taken = [];
  return spots.map(({ x, y, text }) => {
    const half = text.length * 3.8 + 4;
    const cx = x < 0 || x > width ? x : Math.max(half, Math.min(width - half, x));
    const free = (dy) => taken.every((t) => Math.abs(t.y - (y + dy)) >= 15 || Math.abs(t.x - cx) >= t.half + half);
    const dy = [-11, 21, -27, 37, -43, 53, -59, 69].find(free) ?? -11;
    taken.push({ x: cx, y: y + dy, half });
    return { dx: (cx - x).toFixed(1), dy };
  });
}

export function drawMap(v, size, { streets = [], path = [], places = [], around = [] }) {
  const at = (p) => project(v, size, p.lat, p.lon).map((n) => n.toFixed(1));
  const line = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${at(p).join(' ')}`).join('');
  const roads = streets.map((s) => line(s.points.map(([lat, lon]) => ({ lat, lon })))).join('');
  const walked = path.length > 1 ? `<path id="path" d="${line(path)}"/>` : '';
  const spot = (p, attr, shape, label) => { const [x, y] = at(p); return `<g ${attr} transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(label)}"><circle r="12" class="hit"/>${shape}`; };
  const words = (p) => `${p.arcName}, ${p.status}`;
  const labelAt = placeLabels(places.map((p) => { const [x, y] = at(p).map(Number); return { x, y, text: words(p) }; }), size.w);
  return `<path class="streets" d="${roads}"/>${walked}`
    + around.map((p, i) => `${spot(p, `data-around="${i}"`, PIN(p.kind), `${p.name}, ${p.kind}`)}</g>`).join('')
    + places.map((p, i) => `${spot(p, `data-place="${i}"`, SHAPE[p.status], `${p.name}: ${p.status}, ${p.key}`)}<text x="${labelAt[i].dx}" y="${labelAt[i].dy}">${esc(words(p))}</text></g>`).join('');
}
