// Still pictures made from the same streets as the map you can move.
import { meters, streetPath, toScreen } from './49-draw-the-places.js';

const CONTEXT_METERS = 180; // several short blocks beyond the two points in every direction

export function miniMap(pos, place, streets, size = { w: 350, h: 126 }) {
  const [east, north] = meters(pos, place);
  const padding = 2 * CONTEXT_METERS;
  const across = Math.max(Math.abs(east) + padding, (Math.abs(north) + padding) * size.w / size.h);
  const view = { x: east / 2, y: north / 2, across };
  const at = (p) => toScreen(view, size, pos, p).map((n) => Number(n.toFixed(1)));
  const roads = streetPath(streets.filter((s) => s.mark !== 'busy'), at, size);
  const busy = streetPath(streets.filter((s) => s.mark === 'busy'), at, size);
  if (!roads && !busy) return '';
  const [x, y] = at(pos), [dx, dy] = at(place);
  const label = dx >= x ? { x: x - 10, anchor: 'end' } : { x: x + 10, anchor: 'start' };
  return `<svg viewBox="0 0 ${size.w} ${size.h}" role="img" aria-label="Street map with your position circled and the place marked by a square"><path class="roads" d="${roads}"/>${busy ? `<path class="roads busy" d="${busy}"/>` : ''}<circle class="mini-you" cx="${x}" cy="${y}" r="6"/><rect class="mini-place" x="${dx - 6}" y="${dy - 6}" width="12" height="12"/><text class="mini-label" x="${label.x}" y="${y + 4}" text-anchor="${label.anchor}">You</text></svg>`;
}

// Observe the card, since the map itself takes up no space until there are streets to show.
export function watchMiniMaps(app, navNow, data, snapshots, Observer = globalThis.IntersectionObserver) {
  if (!navNow()?.pos || !data?.streets.length || !Observer) return () => {};
  const slots = app.querySelectorAll('.place-card[data-way] > .mini-map[hidden]');
  if (!slots.length) return () => {};
  const observer = new Observer((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      const nav = navNow();
      const place = nav?.options[Number(target.dataset.way)];
      if (!place || !nav.pos) continue;
      const key = JSON.stringify([place.thing, place.lat, place.lon]);
      const slot = target.querySelector('.mini-map');
      let picture = snapshots.get(key);
      // Measure the space at this viewport. If nothing draws, hide it again before the browser paints.
      slot.hidden = false;
      if (!picture) {
        const size = { w: slot.clientWidth, h: slot.clientHeight };
        picture = size.w && size.h ? miniMap(nav.pos, place, data.streets, size) : '';
        if (!picture) { slot.hidden = true; continue; }
        snapshots.set(key, picture);
      }
      slot.innerHTML = picture;
    }
  });
  for (const slot of slots) observer.observe(slot.parentElement);
  return () => observer.disconnect();
}
