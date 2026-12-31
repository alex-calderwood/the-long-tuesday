// A map that works under a finger.
import { placesMap, zoomed, moved, placeAt } from './49-draw-the-places.js';

// Drag, pinch, wheel, the two buttons, and a tap. shown() says what to draw; tap(place, x, y, view, size) is told the
// place under the finger, or null; rest(view, size) is called when a drag or a zoom is over.
export function movingMap(app, svg, { pos, view, shown, tap, rest = () => {} }) {
  let queued = false;
  const size = () => ({ w: svg.clientWidth || 340, h: svg.clientHeight || 340 });
  const draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; const s = size(), { places, streets, chosen, marks } = shown(); svg.setAttribute('viewBox', `0 0 ${s.w} ${s.h}`); svg.innerHTML = placesMap(places, streets, pos, view, s, chosen, marks); });
  };
  const fingers = new Map();
  let dragged = 0;
  const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  svg.addEventListener('pointerdown', (e) => { if (!fingers.size) dragged = 0; fingers.set(e.pointerId, local(e)); try { svg.setPointerCapture(e.pointerId); } catch { /* fine */ } });
  svg.addEventListener('pointermove', (e) => {
    const from = fingers.get(e.pointerId);
    if (!from) return;
    const to = local(e), other = [...fingers].find(([id]) => id !== e.pointerId);
    fingers.set(e.pointerId, to);
    dragged += Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (other) { const gap = (p) => Math.hypot(p[0] - other[1][0], p[1] - other[1][1]) || 1; view = zoomed(view, gap(from) / gap(to)); draw(); }
    else if (dragged > 6) { view = moved(view, size(), to[0] - from[0], to[1] - from[1]); draw(); }
  });
  for (const type of ['pointerup', 'pointercancel']) svg.addEventListener(type, (e) => {
    fingers.delete(e.pointerId);
    if (type === 'pointercancel' || dragged > 6) { rest(view, size()); return; }
    const [x, y] = local(e);
    tap(placeAt(shown().places, view, size(), pos, x, y), x, y, view, size());
    draw();
  });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); view = zoomed(view, e.deltaY > 0 ? 1.15 : 1 / 1.15); draw(); }, { passive: false });
  for (const b of app.querySelectorAll('[data-zoom]')) b.addEventListener('click', () => { view = zoomed(view, b.dataset.zoom === 'in' ? 1 / 1.6 : 1.6); draw(); });
  draw();
  return { draw };
}
