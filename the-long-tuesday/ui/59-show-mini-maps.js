// The map on the walking screen: the streets around you, tilted so that you look along them toward the horizon and turned so that the way you
// face is up, with a yellow arrow lying on the street to where you are going. The look of it is in 10-look-brutal.css (.tilt-map).
// The streets are one north-up drawing. Turning and sliding only move it; it is drawn again after REDRAW_METERS, or when more map has come.
import { meters, streetPath } from './49-draw-the-places.js';
import { makeGlide, whole } from './44-draw-the-compass.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { DEST, STOP } from '../trip/40-keep-the-destination.js';

export const AROUND = 700; // meters of streets drawn each way: far enough to reach the top of the map, where they fade out
const DESIGNED = 225; // the height, in pixels, the view is drawn for. A taller or lower map is the same view, larger or smaller.
export const REDRAW_METERS = 15;
const SHARP = 1.2; // the drawings are this many times as large as they show, so that the near streets stay sharp
const TILT = 60; // degrees the ground leans back

// The streets within AROUND of a point, as paths in meters on a square 2 * AROUND wide, north up. null when there are none.
export function streetLines(center, streets) {
  const at = (p) => { const [east, north] = meters(center, p); return [Number((AROUND + east).toFixed(1)), Number((AROUND - north).toFixed(1))]; };
  const size = { w: 2 * AROUND, h: 2 * AROUND };
  const roads = streetPath(streets.filter((s) => s.mark !== 'busy'), at, size), busy = streetPath(streets.filter((s) => s.mark === 'busy'), at, size);
  return roads || busy ? { roads, busy } : null;
}

// Where you are going: the place you turned toward, else the next stop or the destination, else the loose direction.
const onTheTrip = (o) => o.thing === DEST || o.thing === STOP;
export function headedFor(nav) {
  return nav.options.find((o) => !onTheTrip(o) && o.chosen !== false) || nav.options.find(onTheTrip) || nav.loose || null;
}
// The same numbers the compass is turned by: how far the ground turns (north is up with no heading), and the bearing the arrow lies along.
export function mapShows(nav) {
  const to = headedFor(nav);
  return { spin: typeof nav.heading === 'number' ? whole(-nav.heading) : 0, bearing: to ? whole(to.bearing) : null, to };
}

// The arrow, in meters on the ground from where you are. It is long ahead of you, where the tilt shortens it, and shorter behind you, where
// the ground comes toward the eye and it would leave the map.
const GAP = 16, AHEAD = 180, BEHIND = 100, SHAFT = 18, HEAD = 46, HEAD_LONG = 58;
export const arrowLength = (turn) => Math.round(BEHIND + ((AHEAD - BEHIND) * (1 + Math.cos((turn * Math.PI) / 180))) / 2);
export const arrowShape = (length) => `M${-SHAFT} ${-GAP}V${-(length - HEAD_LONG)}H${-HEAD}L0 ${-length}L${HEAD} ${-(length - HEAD_LONG)}H${SHAFT}V${-GAP}Z`;

const NEAR = AHEAD + 20; // the box of the drawing that holds you and the arrow
const PLACE = 34;
// The marks of places on the ground, in the streets' own meters: a numbered disc for a stop, a square for the destination. side: the square's.
export function tripMarks(center, places, side) {
  const n = (v) => Number(v.toFixed(1));
  return places.map((p) => {
    const [east, north] = meters(center, p), x = n(AROUND + east), y = n(AROUND - north);
    if (p.kind !== 'stop') return `<rect x="${n(x - side / 2)}" y="${n(y - side / 2)}" width="${n(side)}" height="${n(side)}"/>`;
    return `<circle cx="${x}" cy="${y}" r="${n(side * 0.62)}"/><text x="${x}" y="${y}" dy="0.36em" text-anchor="middle" font-size="${n(side * 0.82)}">${p.n}</text>`;
  }).join('');
}
// The streets and, over them, you and the arrow: two layers on the same ground, so that only the streets fade toward the horizon.
const MARKUP = `<div class="tilt-far"><div class="tilt-view"><div class="tilt-plane tilt-streets">
<svg class="tilt-ground" viewBox="0 0 ${2 * AROUND} ${2 * AROUND}" width="${2 * AROUND * SHARP}" height="${2 * AROUND * SHARP}" style="left:${-AROUND * SHARP}px;top:${-AROUND * SHARP}px"><path class="roads"/><path class="busy"/><rect class="tilt-place" visibility="hidden"/><g class="tilt-marks"></g></svg>
</div></div></div><div class="tilt-view"><div class="tilt-plane tilt-mine">
<svg class="tilt-you" viewBox="${-NEAR} ${-NEAR} ${2 * NEAR} ${2 * NEAR}" width="${2 * NEAR * SHARP}" height="${2 * NEAR * SHARP}" style="left:${-NEAR * SHARP}px;top:${-NEAR * SHARP}px"><g class="tilt-toward"><path class="tilt-arrow"/><circle class="tilt-tail" cy="${-GAP}" r="1"/><circle class="tilt-tip" r="1"/></g><circle class="tilt-me" r="10"/></svg>
</div></div>`;

// One map, kept while the screen around it is drawn again. show(slot, nav, streets) puts it in the slot and turns it; with no position or no
// streets the slot stays hidden, and the page is as it is without it.
export function makeTiltMap(doc = globalThis.document) {
  const el = doc.createElement('div');
  el.className = 'tilt-map';
  el.innerHTML = MARKUP;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'The streets around you, the way you face up, with an arrow to where you are going');
  const q = (s) => el.querySelector(s);
  const map = { plane: q('.tilt-streets'), mine: q('.tilt-mine'), ground: q('.tilt-ground'), place: q('.tilt-place'), marks: q('.tilt-marks'), drawings: 0 };
  const roads = q('.roads'), busy = q('.busy'), toward = q('.tilt-toward'), arrow = q('.tilt-arrow'), tip = q('.tilt-tip');
  let center = null, drawnFrom = null, glide = null, lines = null;
  let drawnMarks = '';
  let zoom = 1, mine = 1; // how much larger than drawn the ground shows, and you with the arrow on it

  const draw = ({ spin, bearing, x, y }) => {
    const lean = (size) => `rotateX(${TILT}deg) rotateZ(${spin.toFixed(1)}deg) scale(${(size / SHARP).toFixed(4)})`;
    map.plane.style.transform = lean(zoom);
    map.mine.style.transform = lean(mine);
    map.ground.style.transform = `translate(${(-x * SHARP).toFixed(1)}px, ${(-y * SHARP).toFixed(1)}px)`;
    el.style.setProperty?.('--upright', `${(-spin).toFixed(1)}deg`); // the numbers on the ground stay upright
    const length = arrowLength(whole(bearing + spin));
    toward.setAttribute('transform', `rotate(${bearing.toFixed(1)})`);
    arrow.setAttribute('d', arrowShape(length));
    tip.setAttribute('cy', -length);
  };

  map.show = (slot, nav, streets, { still = false } = {}) => {
    const to = nav && nav.pos ? headedFor(nav) : null;
    if (!to || !streets || !streets.length) { slot.hidden = true; return; }
    if (!center || drawnFrom !== streets || distanceMeters(center, nav.pos) > REDRAW_METERS) {
      const was = center;
      center = { lat: nav.pos.lat, lon: nav.pos.lon };
      drawnFrom = streets;
      lines = streetLines(center, streets);
      if (lines) { map.drawings += 1; roads.setAttribute('d', lines.roads); busy.setAttribute('d', lines.busy); }
      if (was && glide) { const [east, north] = meters(was, center); glide.shift('x', -east); glide.shift('y', north); }
    }
    if (!lines) { slot.hidden = true; return; }
    if (el.parentNode !== slot) slot.appendChild(el);
    slot.hidden = false;
    // The map takes the height that is free. The view grows with it, but the arrow only as far as the width has room for it sideways.
    zoom = (el.clientHeight || DESIGNED) / DESIGNED;
    mine = el.clientWidth ? Math.min(zoom, (el.clientWidth / 2 - 12) / ((AHEAD + BEHIND) / 2)) : zoom;
    el.style.setProperty?.('--thin', (1 / Math.sqrt(zoom)).toFixed(3));
    const side = PLACE / Math.sqrt(zoom);
    const { spin, bearing } = mapShows(nav);
    const [east, north] = meters(center, nav.pos);
    const target = { spin, bearing, x: east, y: -north };
    if (!glide) { glide = makeGlide(target, draw, { angles: ['spin', 'bearing'], alive: () => el.isConnected }); draw(target); }
    else glide.to(target, { still });
    // With stops, every place still ahead that is near enough has its mark.
    const next = nav.options.find((o) => o.thing === STOP);
    const marks = next ? tripMarks(center, [next, ...next.later].filter((p) => distanceMeters(nav.pos, p) <= AROUND), side) : '';
    if (marks !== drawnMarks) map.marks.innerHTML = drawnMarks = marks;
    // The destination, or a place turned toward, has its square on the ground, when it is near enough to be on the map.
    const near = typeof to.thing === 'string' && to.thing !== STOP && distanceMeters(nav.pos, to) <= AROUND;
    if (near) { const [px, py] = meters(center, to); for (const [name, v] of [['x', AROUND + px - side / 2], ['y', AROUND - py - side / 2], ['width', side], ['height', side]]) map.place.setAttribute(name, v.toFixed(1)); }
    map.place.setAttribute('visibility', near ? 'visible' : 'hidden');
  };
  return map;
}
