// The page's side of picking a destination: fetches the search index (only when the player types one) and turns a result into a place.
import { cornersOf, nearestOnStreet } from '../trip/10-find-the-destination.js';
import { findDestination } from '../trip/12-look-up-the-address.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

const tileMiddle = (k) => { const [y, x] = k.split('_').map(Number); return { lat: (y + 0.5) / 100, lon: (x + 0.5) / 100 }; };

export function makeRoutes(map, fetchFn = (...a) => fetch(...a), base = './map/', lookUp = (...a) => fetch(...a)) {
  let index = null;
  return {
    async find(query, near, signal) {
      if (!index) { try { index = await (await fetchFn(`${base}search.json`)).json(); } catch { index = null; } }
      // Street addresses are looked up online (only the typed text goes); names, streets and corners come from the index.
      return findDestination(index, query, { near, fetchFn: lookUp, signal });
    },
    // A search result to a destination { name, lat, lon, kind if it is known }, or null.
    async resolve(r, near) {
      if (r.kind === 'place' || r.kind === 'address') return { name: r.name, lat: r.lat, lon: r.lon, ...(r.placeKind ? { kind: r.placeKind } : {}) };
      const nearest = (keys, n) => (near ? [...keys].sort((a, b) => distanceMeters(near, tileMiddle(a)) - distanceMeters(near, tileMiddle(b))) : keys).slice(0, n);
      if (r.kind === 'corner') { const c = cornersOf(await map.load(nearest(r.tiles, 6)), r.a, r.b, near); return c[0] || null; }
      if (r.kind === 'street') return near ? nearestOnStreet(await map.load(nearest(r.tiles, 2)), r.name, near) : null;
      return null;
    },
  };
}
