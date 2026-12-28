// Still pictures made from the same streets as the map you can move.
import { meters, streetPath, toScreen } from './49-draw-the-places.js';

const SIZE = { w: 144, h: 44 };
const MIN_ACROSS = 320; // enough ground around nearby markers to show the surrounding streets
const INSET = 12; // room for each marker

export function miniMap(pos, place, streets) {
  const [east, north] = meters(pos, place);
  const across = Math.max(MIN_ACROSS, Math.abs(east) * SIZE.w / (SIZE.w - 2 * INSET), Math.abs(north) * SIZE.w / (SIZE.h - 2 * INSET));
  const view = { x: east / 2, y: north / 2, across };
  const at = (p) => toScreen(view, SIZE, pos, p).map((n) => Number(n.toFixed(1)));
  const roads = streetPath(streets, at, SIZE);
  if (!roads) return '';
  const [x, y] = at(pos), [dx, dy] = at(place);
  return `<svg viewBox="0 0 ${SIZE.w} ${SIZE.h}" role="img" aria-label="Street map with your position circled and the place marked by a square"><path class="roads" d="${roads}"/><circle class="mini-you" cx="${x}" cy="${y}" r="3.5"/><rect class="mini-place" x="${dx - 3.5}" y="${dy - 3.5}" width="7" height="7"/></svg>`;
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
      const picture = snapshots.get(key) || miniMap(nav.pos, place, data.streets);
      if (!picture) continue;
      snapshots.set(key, picture);
      const slot = target.querySelector('.mini-map');
      slot.innerHTML = picture;
      slot.hidden = false;
    }
  });
  for (const slot of slots) observer.observe(slot.parentElement);
  return () => observer.disconnect();
}
