// The map on the walking screen: the streets around you, tilted so that you look along them toward the horizon and turned so that the way you
// face is up, with a yellow arrow lying on the street to where you are going. The look of it is in 10-look-brutal.css (.tilt-map).
// The streets are one north-up drawing. Turning and sliding only move it; it is drawn again after REDRAW_METERS, or when more map has come.
import { meters, streetPath } from './49-draw-the-places.js';
import { makeGlide, whole } from './44-draw-the-compass.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { DEST, STOP } from '../trip/40-keep-the-destination.js';
import { optionShape } from './48-draw-the-parts.js';

export const AROUND = 1100; // meters of streets drawn each way: far enough to reach the top of the map, where they fade out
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
  return nav.options.find((o) => !onTheTrip(o) && !o.waiting && o.chosen !== false) || nav.options.find(onTheTrip) || nav.loose || null;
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

// ---- the marks of the places ----
// They stand upright over the map, each where its spot on the ground is seen: the same view as the ground's (10-look-brutal.css), worked out here.
const MARK = 16, SMALL = 6, ME = 12, CLEAR = 2; // pixels: half a mark, a small one, you, and the gap between
const EYE = 1.78; // the eye's distance from the picture, in heights of the map, as in the style
const USUAL_ME = 0.622; // how far down the map you are when nothing needs the room behind you
const TILTS = [TILT, 50, 40];
const NEAREST = 100, FARTHEST = 600; // meters: the view holds at least this much each way, and no more than that
const rad = (d) => (d * Math.PI) / 180;

// A point east and north of you, in meters, to pixels on the map. size: pixels to a meter at your feet.
export function project(east, north, { W, H, me, tilt, size, spin }) {
  const X = size * east, Y = -size * north, c = Math.cos(rad(spin)), s = Math.sin(rad(spin)), x = X * c - Y * s, y = X * s + Y * c;
  const eye = EYE * H, f = eye / Math.max(eye / 8, eye - y * Math.sin(rad(tilt)));
  return { x: W / 2 + x * f, y: me + y * Math.cos(rad(tilt)) * f };
}
// How large a circle on the ground, in pixels at your feet, can be seen whole with room for a mark on it, and where you are then.
function largest(W, H, tilt) {
  const m = MARK + CLEAR, fits = (r) => {
    let left = 0, up = 0, down = 0;
    for (let b = 0; b < 360; b += 5) { const p = project(r * Math.sin(rad(b)), r * Math.cos(rad(b)), { W: 0, H, me: 0, tilt, size: 1, spin: 0 }); left = Math.max(left, Math.abs(p.x)); up = Math.max(up, -p.y); down = Math.max(down, p.y); }
    const me = Math.min(USUAL_ME * H, H - m - down);
    return left <= W / 2 - m && me - up >= m ? me : null;
  };
  let low = 0, high = Math.max(W, H), me = USUAL_ME * H;
  for (let i = 0; i < 24; i++) { const r = (low + high) / 2, at = fits(r); if (at == null) high = r; else { low = r; me = at; } }
  return { r: low, me, tilt };
}
// The map's height on the walking screen: what is left above the bottom bar at the top of the page, so that all of it shows, and never less than
// 20rem; less, 16rem, while the story's opening is there to start under it, or on a small phone, where the page scrolls to the rest.
export const mapHeight = ({ view, top, bar = 0, strip = 0, opening = false }) => (opening ? 256 : Math.max(view < 700 ? 256 : 320, Math.floor(view - top - bar - strip)));

// The view for places up to `far` meters off: the usual one when they fit in it, else from higher up, with you higher on the map and, if it
// takes that, the ground leaning back less. The same at every heading, so that nothing jumps as you turn.
export function fitView(far, W, H) {
  const usual = H / DESIGNED, d = Math.min(FARTHEST, Math.max(NEAREST, far)), views = TILTS.map((t) => largest(W, H, t));
  const best = Math.max(...views.map((v) => v.r)), view = views.find((v) => v.r >= 0.9 * best);
  return view.r / d >= usual ? { size: usual, me: USUAL_ME * H, tilt: TILT } : { size: view.r / d, me: view.me, tilt: view.tilt };
}
// Marks that would cover each other or you are moved apart by the least that does it; one outside the map is held at its edge, in its
// direction from you.
export function spread(marks, me, W, H) {
  const m = MARK, inside = (p) => ({ x: Math.min(W - m, Math.max(m, p.x)), y: Math.min(H - m, Math.max(m, p.y)) });
  const out = marks.map((p) => {
    const dx = p.x - me.x, dy = p.y - me.y;
    const k = Math.min(1, dx > 0 ? (W - m - me.x) / dx : dx < 0 ? (m - me.x) / dx : 1, dy > 0 ? (H - m - me.y) / dy : dy < 0 ? (m - me.y) / dy : 1);
    return inside({ x: me.x + dx * Math.max(0, k), y: me.y + dy * Math.max(0, k) });
  });
  const away = (a, b, need, n) => { const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d >= need) return null; const u = d > 0.01 ? [dx / d, dy / d] : [Math.cos(n * 2.4), Math.sin(n * 2.4)]; return [u[0] * (need - d), u[1] * (need - d)]; };
  for (let pass = 0; pass < 80; pass++) {
    let moved = false;
    out.forEach((a, i) => {
      for (let j = i + 1; j < out.length; j++) {
        const by = away(a, out[j], 2 * m + CLEAR, i + j);
        if (by) { moved = true; Object.assign(a, inside({ x: a.x + by[0] / 2, y: a.y + by[1] / 2 })); out[j] = inside({ x: out[j].x - by[0] / 2, y: out[j].y - by[1] / 2 }); }
      }
      const by = away(a, me, m + ME + CLEAR, i);
      if (by) { moved = true; Object.assign(a, inside({ x: a.x + by[0], y: a.y + by[1] })); }
    });
    if (!moved) break;
  }
  return out;
}

// What the map marks: each option with its number, and, smaller and with none, the places of the route after the next one.
function marksOf(nav) {
  const next = (o) => o.thing === STOP ? 'next' : o.thing === DEST ? 'dest' : 'waiting';
  const options = nav.options.filter((o) => o.thing === STOP || o.thing === DEST || o.waiting || o.chosen).map((o) => ({ lat: o.lat, lon: o.lon, type: next(o), no: o.no || '' }));
  const later = (nav.options.find((o) => o.thing === STOP)?.later || []).map((p) => ({ lat: p.lat, lon: p.lon, type: p.kind === 'dest' ? 'laterdest' : 'laterstop', no: '' }));
  return { options, later };
}
// The marks as drawn when the ground is at {spin, x, y}: placed by the same numbers as the ground, so that they turn and slide with it.
function drawMarks({ options, later }, center, { spin, x, y }, view) {
  const at = (p) => { const [east, north] = meters(center, p); return project(east - x, north + y, { ...view, spin }); };
  const me = { x: view.W / 2, y: view.me }, main = spread(options.map(at), me, view.W, view.H);
  const small = later.map((p) => ({ ...p, at: at(p) })).filter(({ at: a }) => a.x > SMALL && a.x < view.W - SMALL && a.y > SMALL && a.y < view.H - SMALL
    && Math.hypot(a.x - me.x, a.y - me.y) > SMALL + ME && main.every((m) => Math.hypot(a.x - m.x, a.y - m.y) > SMALL + MARK));
  const pin = (p, a, r) => `<g class="pin pin-${p.type}" data-no="${p.no}" transform="translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})">${optionShape(p.type, r, p.no)}</g>`;
  return small.map((p) => pin(p, p.at, SMALL)).join('') + options.map((p, i) => pin(p, main[i], MARK)).join('');
}
// The streets and, over them, you and the arrow: two layers on the same ground, so that only the streets fade toward the horizon.
const MARKUP = `<div class="tilt-far"><div class="tilt-view"><div class="tilt-plane tilt-streets">
<svg class="tilt-ground" viewBox="0 0 ${2 * AROUND} ${2 * AROUND}" width="${2 * AROUND * SHARP}" height="${2 * AROUND * SHARP}" style="left:${-AROUND * SHARP}px;top:${-AROUND * SHARP}px"><path class="roads"/><path class="busy"/></svg>
</div></div></div><div class="tilt-view"><div class="tilt-plane tilt-mine">
<svg class="tilt-you" viewBox="${-NEAR} ${-NEAR} ${2 * NEAR} ${2 * NEAR}" width="${2 * NEAR * SHARP}" height="${2 * NEAR * SHARP}" style="left:${-NEAR * SHARP}px;top:${-NEAR * SHARP}px"><g class="tilt-toward"><path class="tilt-arrow"/><circle class="tilt-tail" cy="${-GAP}" r="1"/><circle class="tilt-tip" r="1"/></g><circle class="tilt-me" r="10"/></svg>
</div></div><svg class="tilt-pins"></svg>`;

// One map, kept while the screen around it is drawn again. show(slot, nav, streets) puts it in the slot and turns it; with no position, no
// streets or nothing to show the slot stays hidden, and the page is as it is without it.
export function makeTiltMap(doc = globalThis.document) {
  const el = doc.createElement('div');
  el.className = 'tilt-map';
  el.innerHTML = MARKUP;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'The streets around you, the way you face up, with where you can go marked by number and an arrow');
  const q = (s) => el.querySelector(s);
  const map = { plane: q('.tilt-streets'), mine: q('.tilt-mine'), ground: q('.tilt-ground'), pins: q('.tilt-pins'), drawings: 0 };
  const roads = q('.roads'), busy = q('.busy'), toward = q('.tilt-toward'), arrow = q('.tilt-arrow'), tip = q('.tilt-tip');
  let center = null, drawnFrom = null, glide = null, lines = null;
  let view = null, marks = null, drawnMarks = '', drawn = null;
  let mine = 1; // how much larger than drawn you and the arrow show

  const draw = (at) => {
    const { spin, bearing, x, y } = drawn = at;
    const lean = (size) => `rotateX(${view.tilt}deg) rotateZ(${spin.toFixed(1)}deg) scale(${(size / SHARP).toFixed(4)})`;
    map.plane.style.transform = lean(view.size);
    map.mine.style.transform = lean(mine);
    map.ground.style.transform = `translate(${(-x * SHARP).toFixed(1)}px, ${(-y * SHARP).toFixed(1)}px)`;
    toward.setAttribute('visibility', bearing == null ? 'hidden' : 'visible');
    if (bearing != null) {
      const length = arrowLength(whole(bearing + spin));
      toward.setAttribute('transform', `rotate(${bearing.toFixed(1)})`);
      arrow.setAttribute('d', arrowShape(length));
      tip.setAttribute('cy', -length);
    }
    const html = drawMarks(marks, center, at, view);
    if (html !== drawnMarks) map.pins.innerHTML = drawnMarks = html;
  };

  map.show = (slot, nav, streets, { still = false } = {}) => {
    const has = nav && nav.pos && (headedFor(nav) || nav.options.some((o) => o.waiting));
    if (!has || !streets || !streets.length) { slot.hidden = true; return; }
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
    marks = marksOf(nav);
    // The view holds every option. The arrow is as large as the map is tall, but only as far as the width has room for it sideways.
    const W = el.clientWidth || 390, H = el.clientHeight || DESIGNED;
    const far = Math.max(0, ...marks.options.map((p) => distanceMeters(nav.pos, p)));
    view = { ...fitView(far, W, H), W, H };
    mine = Math.min(H / DESIGNED, (W / 2 - 12) / ((AHEAD + BEHIND) / 2));
    el.style.setProperty?.('--me', `${view.me.toFixed(1)}px`);
    el.style.setProperty?.('--thin', Math.min(3, view.size ** -0.7).toFixed(3));
    map.pins.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const { spin, bearing } = mapShows(nav);
    const [east, north] = meters(center, nav.pos);
    const target = { spin, bearing, x: east, y: -north };
    if (!glide) { glide = makeGlide(target, draw, { angles: ['spin', 'bearing'], alive: () => el.isConnected }); draw(target); }
    else { glide.to(target, { still }); if (drawn) draw(drawn); }
  };
  return map;
}
