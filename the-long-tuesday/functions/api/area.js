// The map outside New York, run by Cloudflare Pages next to the pages. The page asks for one block of a fixed grid (about 5 km across);
// this site fetches the tiles over it from OpenFreeMap (OpenStreetMap data, free, no key), leaves out what the game does not read, such as the shapes of
// buildings, and hands them on in one piece. The page reads them (navigation/26) and cuts its own tiles. Only the block's number leaves the phone,
// never a position. A block is kept for 30 days.
// One new block counts once, before asking for the tile list or any of its tiles.
import { overLimit } from '../count-lookups.js';
import { packTiles, thinTile, tilesOver } from '../../navigation/26-read-the-vector-tiles.js';

const TILES = 'https://tiles.openfreemap.org/planet'; // says where the newest tiles are
const UA = 'running-story-map/2.0 (+https://running-story.pages.dev)';
const DEGREES = 0.05; // one block: BLOCK tiles of CELL degrees (navigation/25-cut-the-map.js)
const KEEP = 30 * 86400;
const AT_ONCE = 4; // the most their terms allow

// "837_-1753" to [south, west, north, east], or null when it is not a block on the earth.
export function boxOf(k) {
  const m = /^(-?\d{1,4})_(-?\d{1,4})$/.exec(k || '');
  if (!m) return null;
  const s = Number(m[1]) * DEGREES, w = Number(m[2]) * DEGREES;
  if (s < -90 || s >= 90 || w < -180 || w >= 180) return null;
  return [s, w, s + DEGREES, w + DEGREES].map((n) => Number(n.toFixed(2)));
}

// The block's tiles, or null when one of them did not come: a map with a hole in it would be kept for a month.
export async function askForMap(box, { fetchFn = (...a) => fetch(...a), timeoutMs = 12000 } = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
  const get = async (url) => {
    for (let again = 0; ; again++) {
      try { const r = await fetchFn(url, { signal: ctl.signal, headers: { 'user-agent': UA } }); if (r.ok || r.status === 404) return r; if (again) throw new Error(`the map answered ${r.status}`); } catch (e) { if (again || ctl.signal.aborted) throw e; }
    }
  };
  try {
    const where = (await (await get(TILES)).json()).tiles[0], left = tilesOver(box), got = [];
    const work = async () => { while (left.length) { const t = left.shift(), r = await get(where.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y)); if (r.ok) got.push({ ...t, bytes: thinTile(new Uint8Array(await r.arrayBuffer())) }); } }; // 404: nothing there, such as open sea
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    return packTiles(got);
  } catch { return null; } finally { clearTimeout(timer); }
}

const json = (text, status) => new Response(text, { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, waitUntil, deps = {} }) {
  const url = new URL(request.url);
  const k = url.searchParams.get('k');
  const box = boxOf(k);
  if (!box) return json('{"error":"k must be a block of the grid"}', 400);
  const cache = deps.cache || (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(`${url.origin}/api/area?k=${k}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const no = await overLimit('area', { request, waitUntil, deps });
  if (no) return no;
  const bytes = await askForMap(box, deps);
  if (!bytes) return json('{"error":"unavailable"}', 502);
  const res = new Response(bytes, { status: 200, headers: { 'content-type': 'application/x-protobuf', 'cache-control': `public, max-age=${KEEP}` } }); // a type Cloudflare sends compressed
  if (cache) { const put = cache.put(key, res.clone()); if (waitUntil) waitUntil(put); else await put; }
  return res;
}
