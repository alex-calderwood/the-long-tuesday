// The map outside New York, run by Cloudflare Pages next to the pages. The page asks for one block of a fixed grid (about 5 km across);
// this site asks Overpass (OpenStreetMap data) for the named streets and places in it and hands the answer on as it is. The page cuts it
// into tiles. Only the block's number leaves the phone, never a position. A block is kept for 30 days. One that is not kept yet counts
// toward a limit (../count-lookups.js); past it the answer is 429.
import { overLimit } from '../count-lookups.js';

const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const UA = 'running-story-map/1.0 (+https://running-story.pages.dev)';
const DEGREES = 0.05; // one block: BLOCK tiles of CELL degrees (navigation/25-cut-the-map.js)
const KEEP = 30 * 86400;
const MOST = 600; // of the extra places in one block

// "837_-1753" to [south, west, north, east], or null when it is not a block on the earth.
export function boxOf(k) {
  const m = /^(-?\d{1,4})_(-?\d{1,4})$/.exec(k || '');
  if (!m) return null;
  const s = Number(m[1]) * DEGREES, w = Number(m[2]) * DEGREES;
  if (s < -90 || s >= 90 || w < -180 || w >= 180) return null;
  return [s, w, s + DEGREES, w + DEGREES].map((n) => Number(n.toFixed(2)));
}

// The same streets and places as the New York tiles (map/README.md), named trails and outdoor places, and then
// anything else with a name that somebody could walk to (shops, schools, bus stops), as points. Water leaves relations out: a great lake's shore is megabytes.
export const queryFor = (box) => `[out:json][timeout:20][bbox:${box.join(',')}];(
way[highway~"^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|primary_link|secondary_link|tertiary_link)$"][name];
nwr[leisure~"^(park|garden|playground)$"][name];
nw[railway=station][name];nw[station=subway][name];nw[public_transport=station][name];
nwr[amenity~"^(library|place_of_worship|cafe|theatre|townhall|post_office|courthouse|fire_station|marketplace)$"][name];
nwr[tourism~"^(museum|artwork|gallery)$"][name];
nwr[place=square][name];
way[highway~"^(path|footway|track|bridleway|cycleway)$"][name];
node[highway=trailhead][name];node[information=trailhead][name];
nw[tourism~"^(viewpoint|picnic_site|camp_site)$"][name];
nw[leisure~"^(nature_reserve|slipway)$"][name];nw[natural=beach][name];
nw[natural=water][name];nw[man_made~"^(pier|lighthouse)$"][name];
);out tags geom;(
nw[shop][name];node[highway=bus_stop][name];
nw[amenity~"^(restaurant|fast_food|bar|pub|ice_cream|fuel|bank|pharmacy|school|college|university|community_centre|police|clinic|hospital|cinema|arts_centre|social_facility|fountain|grave_yard)$"][name];
nw[tourism~"^(hotel|motel|guest_house|attraction|information|zoo|theme_park)$"][name];
nw[leisure~"^(pitch|sports_centre|stadium|golf_course|track|dog_park|common|marina)$"][name];
nw[historic][name];nw[landuse~"^(cemetery|recreation_ground|village_green)$"][name];
);out tags center ${MOST};`;

// When each server last failed to answer at all. For a minute it is asked after the others.
const down = new Map();
const REST_MS = 60000;
const sleep = (ms) => new Promise((go) => setTimeout(go, ms));

// The answer's text, or null when no server gave a whole one. Overpass says it ran out of time inside a 200. A busy server says so at
// once (429 or 504) and asks to be left alone for some seconds, so there are several rounds, each after a longer wait, up to `budgetMs`.
// A server that does not answer at all is not asked again.
export async function askForMap(box, { fetchFn = (...a) => fetch(...a), pauses = [0, 3000, 6000, 10000, 10000], timeoutMs = 20000, budgetMs = 45000, now = Date.now } = {}) {
  const start = now();
  const resting = (s) => now() - (down.get(s) ?? -Infinity) < REST_MS;
  let servers = [...SERVERS].sort((a, b) => resting(a) - resting(b));
  for (const pause of pauses) {
    if (!servers.length || now() - start + pause > budgetMs) return null;
    if (pause) await sleep(pause);
    for (const server of servers) {
      const left = budgetMs - (now() - start);
      if (left <= 0) return null;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), Math.min(timeoutMs, left));
      try {
        const res = await fetchFn(server, { method: 'POST', signal: ctl.signal, headers: { 'user-agent': UA, accept: 'application/json' }, body: new URLSearchParams({ data: queryFor(box) }) });
        if (res && res.ok) { const text = await res.text(); if (text.trimStart().startsWith('{') && !/"remark":\s*"runtime error/.test(text)) { down.delete(server); return text; } }
      } catch { down.set(server, now()); servers = servers.filter((s) => s !== server); } finally { clearTimeout(timer); }
    }
  }
  return null;
}

const json = (text, status, cacheControl) => new Response(text, { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheControl } });

export async function onRequestGet({ request, waitUntil, deps = {} }) {
  const url = new URL(request.url);
  const k = url.searchParams.get('k');
  const box = boxOf(k);
  if (!box) return json('{"error":"k must be a block of the grid"}', 400, 'no-store');
  const cache = deps.cache || (typeof caches !== 'undefined' ? caches.default : null);
  const key = new Request(`${url.origin}/api/area?k=${k}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const no = await overLimit('area', { request, waitUntil, deps });
  if (no) return no;
  const text = await askForMap(box, deps);
  if (!text) return json('{"error":"unavailable"}', 502, 'no-store');
  const res = json(text, 200, `public, max-age=${KEEP}`);
  if (cache) { const put = cache.put(key, res.clone()); if (waitUntil) waitUntil(put); else await put; }
  return res;
}
