// Makes the places screen work under a finger: drag and zoom the map, tap a place on it, and narrow the list by name or kind.
import { placesMap, firstView, zoomed, moved, placeAt, tappedHtml } from './49-draw-the-places.js';

let kept = null; // the view, kept while the screen is drawn again around the same spot
export function showPlacesMap(app, { places, streets, pos }) {
  const svg = app.querySelector('#places-map');
  if (!svg) return;
  let view = kept && kept.pos.lat === pos.lat && kept.pos.lon === pos.lon ? kept.view : firstView(places);
  let chosen = null, shown = places, queued = false;
  const size = () => ({ w: svg.clientWidth || 340, h: svg.clientHeight || 340 });
  const draw = () => {
    kept = { pos, view };
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; const s = size(); svg.setAttribute('viewBox', `0 0 ${s.w} ${s.h}`); svg.innerHTML = placesMap(shown, streets, pos, view, s, chosen); });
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
    if (type === 'pointercancel' || dragged > 6) return;
    chosen = placeAt(shown, view, size(), pos, ...local(e));
    app.querySelector('#place-tapped').innerHTML = chosen ? tappedHtml(chosen) : '';
    draw();
  });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); view = zoomed(view, e.deltaY > 0 ? 1.15 : 1 / 1.15); draw(); }, { passive: false });
  for (const b of app.querySelectorAll('[data-zoom]')) b.addEventListener('click', () => { view = zoomed(view, b.dataset.zoom === 'in' ? 1 / 1.6 : 1.6); draw(); });

  const q = app.querySelector('#places-q');
  const picks = [...app.querySelectorAll('[data-kind-pick]')], rows = [...app.querySelectorAll('.place-list li')];
  const narrow = () => {
    const words = q.value.trim().toLowerCase(), kinds = picks.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.kindPick);
    const fits = rows.map((li) => li.dataset.words.includes(words) && (!kinds.length || kinds.includes(li.dataset.kind)));
    rows.forEach((li, i) => { li.hidden = !fits[i]; });
    shown = places.filter((_, i) => fits[i]);
    app.querySelector('#places-none').hidden = shown.length > 0;
    draw();
  };
  q.addEventListener('input', narrow);
  for (const b of picks) b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); narrow(); });
  draw();
}
