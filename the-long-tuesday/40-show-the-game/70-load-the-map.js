// Fetches map tiles from this site's own files, once each, and keeps them. No map service, no key.
import { neighborKeys, tileKey, tileUrl, decodeTile, mergeTiles } from '../35-find-your-way/20-read-the-tiles.js';

export function makeMap(fetchFn = (...a) => fetch(...a), base = './map/') {
  const tiles = new Map(); // key -> decoded tile (or the empty tile)
  let index = null;
  const empty = { streets: [], corners: [], places: [] };

  async function loadIndex() {
    if (index) return index;
    try { index = new Set((await (await fetchFn(`${base}index.json`)).json()).tiles); } catch { index = new Set(); }
    return index;
  }
  async function loadTile(key) {
    if (tiles.has(key)) return tiles.get(key);
    const idx = await loadIndex();
    let d = empty;
    if (idx.has(key)) { try { const r = await fetchFn(tileUrl(key, base)); if (r.ok) d = decodeTile(await r.json()); } catch { d = empty; } }
    tiles.set(key, d);
    return d;
  }
  return {
    // Any tiles by key, merged (a walk with a destination loads the box around it). Missing ones are empty.
    async load(keys) { return mergeTiles(await Promise.all(keys.map(loadTile))); },
    // The map around you, and whether your own tile is on it at all.
    async around(lat, lon) {
      const idx = await loadIndex();
      const covered = idx.has(tileKey(lat, lon));
      const data = mergeTiles(await Promise.all(neighborKeys(lat, lon).map(loadTile)));
      return { covered, data };
    },
  };
}
