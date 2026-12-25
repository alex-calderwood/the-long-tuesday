// The page's side of getting there on time: fetches the search index (only when the player opens the setting)
// and the tiles in the box around a trip, from this site's own files, and keeps the street distances to the destination.
import { cornersOf, nearestOnStreet } from '../37-get-there-on-time/10-find-the-destination.js';
import { findDestination } from '../37-get-there-on-time/12-look-up-the-address.js';
import { buildNetwork, distanceField, streetMeters, tilesInBox } from '../37-get-there-on-time/20-measure-the-streets.js';
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';

export const MAX_TILES = 160; // the most tiles one trip loads (an 8 km trip with room to wander)
const tileMiddle = (k) => { const [y, x] = k.split('_').map(Number); return { lat: (y + 0.5) / 100, lon: (x + 0.5) / 100 }; };

export function makeRoutes(map, fetchFn = (...a) => fetch(...a), base = './map/', lookUp = (...a) => fetch(...a)) {
  let index = null;
  let region = null; // { dest, keys: Set, net, field }
  const timing = [];
  return {
    timing,
    async find(query, near) {
      if (!index) { try { index = await (await fetchFn(`${base}search.json`)).json(); } catch { index = null; } }
      // Street addresses are looked up online (only the typed text goes); names, streets and corners come from the index.
      return findDestination(index, query, { near, fetchFn: lookUp });
    },
    // A search result to a destination { name, lat, lon }, or null.
    async resolve(r, near) {
      if (r.kind === 'place' || r.kind === 'address') return { name: r.name, lat: r.lat, lon: r.lon };
      const nearest = (keys, n) => (near ? [...keys].sort((a, b) => distanceMeters(near, tileMiddle(a)) - distanceMeters(near, tileMiddle(b))) : keys).slice(0, n);
      if (r.kind === 'corner') { const c = cornersOf(await map.load(nearest(r.tiles, 6)), r.a, r.b, near); return c[0] || null; }
      if (r.kind === 'street') return near ? nearestOnStreet(await map.load(nearest(r.tiles, 2)), r.name, near) : null;
      return null;
    },
    // Street distances to dest over the box around here and dest, widened by pad meters (fewer if that is too many tiles).
    // Kept while the same destination's box still holds here.
    async toward(dest, here, pad) {
      let p = pad;
      let keys = tilesInBox([here, dest], p);
      while (keys.length > MAX_TILES && p > 300) { p = Math.round(p * 0.8); keys = tilesInBox([here, dest], p); }
      if (region && region.dest.lat === dest.lat && region.dest.lon === dest.lon && keys.every((k) => region.keys.has(k))) return region;
      const data = await map.load(keys);
      const t0 = performance.now();
      const net = buildNetwork(data);
      const t1 = performance.now();
      const field = distanceField(net, dest);
      const t2 = performance.now();
      timing.push({ tiles: keys.length, points: net.count, buildMs: Math.round(t1 - t0), fieldMs: Math.round(t2 - t1) });
      region = { dest, keys: new Set(keys), net, field };
      return region;
    },
    meters: (r, p) => streetMeters(r.net, r.field, p),
  };
}
