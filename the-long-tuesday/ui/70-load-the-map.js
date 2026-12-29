// Fetches map tiles, once each, and keeps them. New York's are this site's own files. Anywhere else the map comes in blocks from this
// site's /api/area (functions/api/area.js), which gets it from OpenFreeMap.
import { neighborKeys, tileKey, tileUrl, decodeTile, mergeTiles, tilesInBox } from '../navigation/20-read-the-tiles.js';
import { blockOf, cutBlock } from '../navigation/25-cut-the-map.js';
import { readBlock } from '../navigation/26-read-the-vector-tiles.js';

export const AREA_URL = '/api/area';
const AT_ONCE = 2; // blocks asked for at the same time: it is a shared public service

const REFUSED = Symbol('busy');

export function makeMap(fetchFn = (...a) => fetch(...a), base = './map/') {
  const tiles = new Map(); // key -> decoded tile (or the empty tile)
  const blocks = new Map(); // block -> a promise of its tiles, or of null when it did not come
  let index = null;
  let asking = 0;
  const queue = [];
  const empty = { streets: [], corners: [], places: [] };

  async function loadIndex() {
    if (index) return index;
    try { index = new Set((await (await fetchFn(`${base}index.json`)).json()).tiles); } catch { return new Set(); }
    return index;
  }
  async function askForBlock(block) {
    if (asking >= AT_ONCE) await new Promise((go) => queue.push(go));
    asking += 1;
    try {
      const r = await fetchFn(`${AREA_URL}?k=${block}`);
      if (r.status === 429) return REFUSED;
      if (!r.ok) return null;
      // A block this site kept from before it asked OpenFreeMap is an Overpass answer, which is JSON.
      return cutBlock(r.headers && /protobuf/.test(r.headers.get('content-type')) ? readBlock(await r.arrayBuffer()) : await r.json(), block);
    } catch { return null; } finally { asking -= 1; if (queue.length) queue.shift()(); }
  }
  // A block that did not come is asked for again next time.
  function loadBlock(block) {
    if (!blocks.has(block)) blocks.set(block, askForBlock(block).then((b) => { if (!b || b === REFUSED) blocks.delete(block); return b; }));
    return blocks.get(block);
  }
  // live: also ask for tiles that are not among this site's files. null when one was asked for and did not come.
  async function loadTile(key, live, onBusy) {
    if (tiles.has(key)) return tiles.get(key);
    const idx = await loadIndex();
    if (!idx.has(key)) {
      if (!live) return empty;
      const block = await loadBlock(blockOf(key));
      if (block === REFUSED) { onBusy?.(); return null; }
      return block ? block.get(key) || empty : null;
    }
    let d = empty;
    try { const r = await fetchFn(tileUrl(key, base)); if (r.ok) d = decodeTile(await r.json()); } catch { d = empty; }
    tiles.set(key, d);
    return d;
  }
  const isLive = async (points) => { const idx = await loadIndex(); return points.some((p) => !idx.has(tileKey(p.lat, p.lon))); };
  return {
    // Any tiles by key, merged (a walk with a destination loads the box around it). Missing ones are empty.
    // They are asked for live only when one of `points` (you, the destination) is off this site's own map.
    async load(keys, points = []) {
      const live = await isLive(points);
      return mergeTiles((await Promise.all(keys.map((k) => loadTile(k, live)))).map((d) => d || empty));
    },
    // The map around you, `meters` out (your tile and its neighbors without it), whether there is one (outside New York it can fail
    // to come), and whether it is live. onPart: told what there is so far each time more of it has come.
    async around(lat, lon, meters = 0, { onPart = null } = {}) {
      const live = await isLive([{ lat, lon }]);
      // Only a refusal where you stand delays a walk. Still draw whatever comes from other blocks.
      let busy = false;
      const here = tileKey(lat, lon);
      const own = await loadTile(here, live, () => { busy = true; });
      const got = [];
      let told = false;
      const tell = () => { if (!onPart || told) return; told = true; setTimeout(() => { told = false; onPart(mergeTiles(got)); }); };
      const keys = meters ? tilesInBox([{ lat, lon }], meters) : neighborKeys(lat, lon);
      const all = await Promise.all(keys.map(async (k) => {
        if (busy && blockOf(k) === blockOf(here)) return null;
        const d = await loadTile(k, live);
        if (d) { got.push(d); tell(); }
        return d;
      }));
      const data = mergeTiles(all.map((d) => d || empty));
      return { covered: !!own, live, data, busy };
    },
  };
}
