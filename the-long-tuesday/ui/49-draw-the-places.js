// The map a destination is picked from: the streets, the places and you. Pure. What moves the map is in 57-move-the-places-map.js.
import { kindPicture } from './48-draw-the-parts.js';

export const placeId = (o) => `${o.kind}@${o.lat.toFixed(5)},${o.lon.toFixed(5)}`;
export const mapBox = (id, label) => `<div class="places-map"><svg id="${id}" aria-label="${label}"></svg><div class="places-zoom"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button></div></div>`;

// ---- the map ----
// view: { x, y, across }: its middle in meters east and north of you, and the meters across it.
const NEAREST = 40; // the first view holds about this many
export const firstView = (places) => ({ x: 0, y: 0, across: Math.max(500, Math.min(6000, 2.2 * (places[Math.min(NEAREST, places.length) - 1] || { dist: 500 }).dist)) });
export const meters = (pos, p) => [(p.lon - pos.lon) * 111320 * Math.cos((pos.lat * Math.PI) / 180), (p.lat - pos.lat) * 110574];
export const toScreen = (view, size, pos, p) => { const k = size.w / view.across, [x, y] = meters(pos, p); return [size.w / 2 + (x - view.x) * k, size.h / 2 - (y - view.y) * k]; };
// Back from a point on the screen to the ground.
export const fromScreen = (view, size, pos, x, y) => { const k = view.across / size.w; return { lat: pos.lat + (view.y + (size.h / 2 - y) * k) / 110574, lon: pos.lon + (view.x + (x - size.w / 2) * k) / (111320 * Math.cos((pos.lat * Math.PI) / 180)) }; };
export const zoomed = (view, factor) => ({ ...view, across: Math.max(250, Math.min(12000, view.across * factor)) });
export const moved = (view, size, dx, dy) => ({ ...view, x: view.x - (dx * view.across) / size.w, y: view.y + (dy * view.across) / size.w });
// The place nearest a tap, within a fingertip.
export function placeAt(places, view, size, pos, x, y, reach = 26) {
  let best = null, least = reach;
  for (const p of places) { const [px, py] = toScreen(view, size, pos, p); const d = Math.hypot(px - x, py - y); if (d < least) { least = d; best = p; } }
  return best;
}
// Street segments that could meet the view. The SVG clips them to the edge.
export function streetPath(streets, at, size) {
  const paths = [];
  for (const street of streets) {
    let last = null, drawing = false;
    for (const [lat, lon] of street.points) {
      const p = at({ lat, lon });
      const visible = last && Math.max(last[0], p[0]) >= 0 && Math.min(last[0], p[0]) <= size.w
        && Math.max(last[1], p[1]) >= 0 && Math.min(last[1], p[1]) <= size.h;
      if (visible) paths.push(`${drawing ? '' : `M${last.join(' ')}`}L${p.join(' ')}`);
      drawing = visible;
      last = p;
    }
  }
  return paths.join('');
}

const DOT_ROOM = 20; // pixels
// marks: the places already chosen, [{ lat, lon, kind: 'start', 'stop' or 'dest', n }]: a ring, a numbered disc and a square.
export function placesMap(places, streets, pos, view, size, chosen = null, marks = []) {
  const at = (p) => toScreen(view, size, pos, p).map((n) => Number(n.toFixed(1)));
  const inside = ([x, y]) => x > -20 && y > -20 && x < size.w + 20 && y < size.h + 20;
  const roads = streetPath(streets, at, size);
  const seen = places.map((p) => [p, at(p)]).filter(([, xy]) => inside(xy));
  const signs = seen.length <= 45; // few enough on screen to draw each one's picture
  const pin = ([p, [x, y]]) => {
    const on = chosen && placeId(p) === placeId(chosen);
    return on || signs ? `<g class="pin${on ? ' on' : ''}" transform="translate(${x} ${y})"><path d="M-11 -30H11V-8H5L0 0L-5 -8H-11Z"/><g transform="translate(-8 -27) scale(.667)">${kindPicture(p.kind).replace(/<\/?svg[^>]*>/g, '')}</g></g>` : `<rect class="dot" x="${x - 4}" y="${y - 4}" width="8" height="8"/>`;
  };
  const [mx, my] = at(pos);
  // In a city there are more places than there is room for: one dot in each small square, counted from where you are so that dragging changes none.
  const taken = new Set();
  const room = ([, [x, y]]) => { const k = `${Math.floor((x - mx) / DOT_ROOM)},${Math.floor((y - my) / DOT_ROOM)}`; return signs || (!taken.has(k) && !!taken.add(k)); };
  const order = seen.filter(room).filter(([p]) => !(chosen && placeId(p) === placeId(chosen))).concat(seen.filter(([p]) => chosen && placeId(p) === placeId(chosen)));
  const mark = (p) => {
    const [x, y] = at(p);
    if (p.kind === 'dest') return `<rect class="trip-mark" x="${x - 11}" y="${y - 11}" width="22" height="22"/>`;
    return `<circle class="trip-mark${p.kind === 'start' ? ' from' : ''}" cx="${x}" cy="${y}" r="13"/>${p.n ? `<text class="trip-no" x="${x}" y="${y}" dy="0.36em" text-anchor="middle">${p.n}</text>` : ''}`;
  };
  return `<path class="roads" d="${roads}"/>${order.map(pin).join('')}${marks.map(mark).join('')}<g class="you-here" transform="translate(${mx} ${my})"><circle r="10"/><circle class="in" r="4"/></g>`;
}
