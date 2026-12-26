// How often this site asks the free services behind the map and the addresses. An answer that is already kept is handed out without coming
// here, so only lookups that would go out are counted: for each visitor by the hour, and for everybody together by the day (UTC).
// The counts are in Cloudflare's own cache, and in this copy's memory for lookups that arrive at the same moment. That needs nothing set up,
// but it is a brake and not a meter: every data center counts for itself, a count can be lost early, and copies running side by side can
// miss a few of each other's. A limit does not save the request itself: it has already run this function, and is on the bill.
//
// A visitor's address is never kept or logged. The count goes under a hash of it with a random salt that changes every hour, and neither is
// used after that hour. This file has no onRequest, so Cloudflare makes no page of it.
const HOUR = 3600, DAY = 86400;

// Map: the start of a walk asks for 4 to 6 blocks and nearly always at most 9, a marathon for 20 to 35. So 90 is ten players behind one
// address, each on ground nobody has walked. Overpass asks its users to stay near 10,000 requests a day, and one block can take ten tries.
// Addresses: one that is found takes 3 or 4 lookups as it is typed, one that never is up to 20. So 200 is ten players typing one of those.
export const LIMITS = { area: { visitor: 90, all: 1000 }, geocode: { visitor: 200, all: 3000 } };

// An IPv6 home or phone has a whole network of addresses, the first four groups; it counts as one visitor.
export function networkOf(address) {
  if (!address.includes(':') || address.includes('.')) return address;
  const [head, tail] = address.split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

const counted = new Map(); // name -> { n, until }
let salt = { hour: null, value: '' };

const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function openCounts() { try { return typeof caches === 'undefined' ? null : await caches.open('lookups-counted'); } catch { return null; } }

// null when this lookup may go out, and then it is counted. Otherwise the answer to give: 429, and when to come back.
export async function overLimit(kind, { request, waitUntil, deps = {} }) {
  const { limits = LIMITS[kind], now = Date.now } = deps;
  const counts = deps.counts === undefined ? await openCounts() : deps.counts;
  const seconds = Math.floor(now() / 1000);
  const hour = Math.floor(seconds / HOUR), today = Math.floor(seconds / DAY);
  for (const [name, c] of counted) if (c.until <= seconds) counted.delete(name);

  const { origin } = new URL(request.url);
  const read = async (name) => { try { const hit = await counts.match(new Request(`${origin}/lookups-counted/${name}`)); return hit ? await hit.text() : null; } catch { return null; } };
  const write = async (name, value, until) => { try { await counts.put(new Request(`${origin}/lookups-counted/${name}`), new Response(String(value), { headers: { 'cache-control': `max-age=${until - seconds}` } })); } catch { /* the count in memory still holds */ } };

  const all = { name: `${kind}/all/${today}`, most: limits.all, until: (today + 1) * DAY };
  const both = [all];
  const address = request.headers.get('cf-connecting-ip'); // Cloudflare sets it on every request. On your own computer there is none.
  if (address) {
    if (salt.hour !== hour) salt = { hour, value: crypto.randomUUID() };
    const mine = salt.value, until = (hour + 1) * HOUR;
    const shared = await read(`salt/${hour}`);
    if (!shared) await write(`salt/${hour}`, mine, until);
    both.unshift({ name: `${kind}/${await hash(`${shared || mine} ${networkOf(address)}`)}/${hour}`, most: limits.visitor, until });
  }
  const kept = await Promise.all(both.map((c) => read(c.name)));
  // From here nothing waits until both counts are taken, so two lookups in this copy never take the same number.
  for (const [i, c] of both.entries()) c.n = Math.max(Number(kept[i]) || 0, counted.get(c.name)?.n || 0);
  const full = both.find((c) => c.n >= c.most);
  if (full) return new Response('{"error":"busy"}', { status: 429, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'retry-after': String(full.until - seconds) } });
  for (const c of both) counted.set(c.name, { n: c.n + 1, until: c.until });
  const written = Promise.all(both.map((c) => write(c.name, c.n + 1, c.until)));
  if (waitUntil) waitUntil(written); else await written;
  return null;
}
