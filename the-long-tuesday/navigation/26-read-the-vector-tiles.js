// Reads vector tiles (the Mapbox format, in the layers of OpenMapTiles, as OpenFreeMap serves them) into the same list of OpenStreetMap
// things that 25-cut-the-map.js cuts. /api/area sends one block as its tiles one after another: x, y and length, then the bytes. Pure.
const ZOOM = 14;
export const LAYERS = ['transportation_name', 'poi', 'park', 'water_name'];

// ---- the format ----
function* fieldsOf(b, from = 0, to = b.length) {
  let at = from;
  const int = () => { let v = 0, m = 1, c; do { c = b[at++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v; };
  while (at < to) {
    const tag = int(), type = tag & 7;
    if (type === 0) yield { field: tag >> 3, value: int() };
    else if (type === 2) { const n = int(); yield { field: tag >> 3, from: at, to: at + n }; at += n; }
    else if (type === 5 || type === 1) { yield { field: tag >> 3, at }; at += type === 5 ? 4 : 8; }
    else throw new Error('not a vector tile');
  }
}
const words = new TextDecoder();
const textAt = (b, f) => words.decode(b.subarray(f.from, f.to));
function* intsIn(b, f) { let at = f.from; while (at < f.to) { let v = 0, m = 1, c; do { c = b[at++]; v += (c & 127) * m; m *= 128; } while (c & 128); yield v; } }
const signed = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);

// Only what the game reads, as bytes. Most of a tile is the shapes of buildings.
export function thinTile(b) {
  const keep = [];
  let at = 0;
  for (const f of fieldsOf(b)) {
    if (f.field === 3) for (const g of fieldsOf(b, f.from, f.to)) if (g.field === 1) { if (LAYERS.includes(textAt(b, g))) keep.push(b.subarray(at, f.to)); break; }
    at = f.to ?? at;
  }
  const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  let n = 0;
  for (const k of keep) { out.set(k, n); n += k.length; }
  return out;
}

// [{ layer, type (1 point, 2 line, 3 area), tags, parts: [[[x, y], ...], ...], extent }]
export function readTile(b) {
  const out = [];
  for (const l of fieldsOf(b)) {
    if (l.field !== 3) continue;
    let layer = '', extent = 4096;
    const keys = [], values = [], features = [];
    for (const f of fieldsOf(b, l.from, l.to)) {
      if (f.field === 1) layer = textAt(b, f);
      else if (f.field === 2) features.push(f);
      else if (f.field === 3) keys.push(textAt(b, f));
      else if (f.field === 4) { let v; for (const g of fieldsOf(b, f.from, f.to)) v = g.field === 1 ? textAt(b, g) : g.field === 6 ? signed(g.value) : g.value; values.push(v); }
      else if (f.field === 5) extent = f.value;
    }
    for (const f of features) {
      let type = 0;
      const tags = {}, parts = [];
      for (const g of fieldsOf(b, f.from, f.to)) {
        if (g.field === 3) type = g.value;
        else if (g.field === 2) { const t = [...intsIn(b, g)]; for (let i = 0; i + 1 < t.length; i += 2) tags[keys[t[i]]] = values[t[i + 1]]; }
        else if (g.field === 4) {
          const n = [...intsIn(b, g)];
          let x = 0, y = 0;
          for (let i = 0; i < n.length;) {
            const what = n[i] & 7;
            let times = n[i++] >> 3;
            if (what === 7) continue;
            while (times--) { x += signed(n[i++]); y += signed(n[i++]); if (what === 1) parts.push([]); parts.at(-1).push([x, y]); }
          }
        }
      }
      out.push({ layer, type, tags, parts, extent });
    }
  }
  return out;
}

// ---- what is in it, in OpenStreetMap's words ----
// A tile's line goes on a little past its edge, where the next tile has it too: each keeps its own part.
function cutAtTheEdge(line, max) {
  const out = [];
  let cur = null;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], d = [b[0] - a[0], b[1] - a[1]];
    let from = 0, to = 1;
    for (const k of [0, 1]) {
      if (!d[k]) { if (a[k] < 0 || a[k] > max) from = 2; continue; }
      const s = -a[k] / d[k], t = (max - a[k]) / d[k];
      from = Math.max(from, Math.min(s, t)); to = Math.min(to, Math.max(s, t));
    }
    if (from >= to) { cur = null; continue; }
    const at = (t) => (t === 0 ? a : t === 1 ? b : [a[0] + d[0] * t, a[1] + d[1] * t]);
    if (!cur || from > 0) out.push(cur = [at(from)]);
    cur.push(at(to));
    if (to < 1) cur = null;
  }
  return out;
}

const NEAR = 3; // tile units, about two meters
// In OpenStreetMap streets that meet share a point, and that is how a corner is known. A tile's lines are rounded and joined up, so the point is put
// back: where two lines with different names, on the same level, cross, or one ends on the other.
export function putBackTheCorners(lines) {
  const SIDE = 128, grid = new Map(), found = lines.map((l) => l.points.map(() => []));
  lines.forEach((l, n) => { for (let i = 0; i + 1 < l.points.length; i++) {
    const [a, b] = [l.points[i], l.points[i + 1]];
    for (let x = Math.floor((Math.min(a[0], b[0]) - NEAR) / SIDE); x <= Math.floor((Math.max(a[0], b[0]) + NEAR) / SIDE); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - NEAR) / SIDE); y <= Math.floor((Math.max(a[1], b[1]) + NEAR) / SIDE); y++) {
      const k = x * 4096 + y; (grid.get(k) || grid.set(k, []).get(k)).push([n, i]);
    }
  } });
  const done = new Set();
  const meet = (a, b, c, d) => {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], cross = r[0] * s[1] - r[1] * s[0], w = [c[0] - a[0], c[1] - a[1]];
    if (cross) { const t = (w[0] * s[1] - w[1] * s[0]) / cross, u = (w[0] * r[1] - w[1] * r[0]) / cross; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [a[0] + r[0] * t, a[1] + r[1] * t]; }
    const off = (p, q, o) => { const v = [o[0] - q[0], o[1] - q[1]], m = v[0] ** 2 + v[1] ** 2, t = m ? Math.max(0, Math.min(1, ((p[0] - q[0]) * v[0] + (p[1] - q[1]) * v[1]) / m)) : 0; return Math.hypot(p[0] - q[0] - v[0] * t, p[1] - q[1] - v[1] * t); };
    for (const [p, q, o] of [[a, c, d], [b, c, d], [c, a, b], [d, a, b]]) if (off(p, q, o) <= NEAR) return p;
    return null;
  };
  for (const here of grid.values()) for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
    const [[n, a], [m, b]] = [here[i], here[j]];
    if (lines[n].name === lines[m].name || lines[n].level !== lines[m].level) continue;
    const k = n < m ? `${n},${a},${m},${b}` : `${m},${b},${n},${a}`;
    if (done.has(k)) continue;
    done.add(k);
    const at = meet(lines[n].points[a], lines[n].points[a + 1], lines[m].points[b], lines[m].points[b + 1]);
    if (at) { const p = at.map((v) => Math.round(v * 2) / 2); found[n][a].push(p); found[m][b].push(p); }
  }
  return lines.map((l, n) => ({ ...l, points: l.points.flatMap((p, i) => {
    const more = found[n][i].map((q) => [Math.hypot(q[0] - p[0], q[1] - p[1]), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return [p, ...more];
  }) }));
}

const ROADS = { primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', track: 'track' };
const PATHS = ['pedestrian', 'path', 'footway', 'cycleway', 'bridleway'];
const roadOf = (t) => (t.class === 'path' ? (PATHS.includes(t.subclass) ? t.subclass : null) : ROADS[t.class] || null);
// A place comes with the value of its tag and not the key.
const KEYS = {
  leisure: ['park', 'garden', 'playground', 'pitch', 'sports_centre', 'stadium', 'golf_course', 'track', 'dog_park', 'common', 'marina', 'slipway', 'nature_reserve'],
  amenity: ['library', 'place_of_worship', 'cafe', 'theatre', 'townhall', 'post_office', 'courthouse', 'fire_station', 'marketplace', 'restaurant', 'fast_food', 'bar', 'pub', 'ice_cream', 'fuel', 'bank', 'pharmacy', 'school', 'college', 'university', 'community_centre', 'police', 'clinic', 'hospital', 'cinema', 'arts_centre', 'social_facility', 'fountain', 'grave_yard'],
  tourism: ['museum', 'artwork', 'gallery', 'viewpoint', 'picnic_site', 'camp_site', 'hotel', 'motel', 'guest_house', 'attraction', 'information', 'zoo', 'theme_park'],
  landuse: ['cemetery', 'recreation_ground', 'village_green'],
  historic: ['monument', 'castle', 'ruins', 'memorial', 'archaeological_site'],
  highway: ['bus_stop'],
};
const KEY_OF = new Map(Object.entries(KEYS).flatMap(([k, vs]) => vs.map((v) => [v, k])));
const SHOPS = ['shop', 'grocery', 'clothing_store', 'alcohol_shop', 'music', 'laundry', 'hairdresser', 'bakery', 'butcher', 'car'];
function placeOf(t, layer) {
  if (layer === 'park') return { leisure: /reserve|protected|wilderness/.test(t.class || '') ? 'nature_reserve' : 'park' };
  if (layer === 'water_name') return ['lake', 'pond', 'bay'].includes(t.class) ? { natural: 'water' } : null;
  const v = t.subclass;
  if (t.class === 'railway') return v === 'subway' ? { station: 'subway' } : ['station', 'halt', 'tram_stop'].includes(v) ? { railway: 'station' } : null;
  if (KEY_OF.has(v)) return { [KEY_OF.get(v)]: v };
  if (KEY_OF.has(t.class)) return { [KEY_OF.get(t.class)]: t.class };
  return SHOPS.includes(t.class) ? { shop: v || 'yes' } : null;
}

const unpack = (buffer) => {
  const view = new DataView(buffer), out = [];
  for (let at = 0; at + 12 <= buffer.byteLength;) { const [x, y, n] = [view.getUint32(at), view.getUint32(at + 4), view.getUint32(at + 8)]; out.push({ x, y, bytes: new Uint8Array(buffer, at + 12, n) }); at += 12 + n; }
  return out;
};
export function packTiles(tiles) {
  const out = new Uint8Array(tiles.reduce((n, t) => n + 12 + t.bytes.length, 0)), view = new DataView(out.buffer);
  let at = 0;
  for (const { x, y, bytes } of tiles) { view.setUint32(at, x); view.setUint32(at + 4, y); view.setUint32(at + 8, bytes.length); out.set(bytes, at + 12); at += 12 + bytes.length; }
  return out;
}
// The tiles that cover [south, west, north, east].
export function tilesOver([s, w, n, e]) {
  const size = 2 ** ZOOM, xOf = (lon) => Math.floor(((lon + 180) / 360) * size), yOf = (lat) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * size); };
  const most = (v) => Math.max(0, Math.min(size - 1, v)), out = [];
  for (let x = most(xOf(w)); x <= most(xOf(e - 1e-9)); x++) for (let y = most(yOf(n - 1e-9)); y <= most(yOf(s)); y++) out.push({ z: ZOOM, x, y });
  return out;
}

// What /api/area sent, as the answer 25-cut-the-map.js takes: { elements }.
export function readBlock(buffer) {
  const elements = [], size = 2 ** ZOOM;
  for (const { x, y, bytes } of unpack(buffer)) {
    const lines = [];
    let extent = 4096;
    const spot = ([px, py]) => ({ lon: ((x + px / extent) / size) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / extent)) / size))) * 180) / Math.PI });
    const inside = ([px, py]) => px >= 0 && py >= 0 && px < extent && py < extent;
    for (const f of readTile(bytes)) {
      extent = f.extent;
      if (!f.tags.name) continue;
      if (f.layer === 'transportation_name') {
        const highway = f.type === 2 && roadOf(f.tags);
        if (highway) for (const part of f.parts) for (const points of cutAtTheEdge(part, extent)) lines.push({ name: f.tags.name, highway, level: f.tags.layer || 0, points });
        continue;
      }
      const place = placeOf(f.tags, f.layer);
      if (!place || !f.parts.length) continue;
      // A lake's name lies along a line: the middle of it.
      const at = f.type === 1 ? f.parts[0][0] : f.type === 2 ? f.parts[0][f.parts[0].length >> 1] : null;
      if (at && inside(at)) elements.push({ type: 'node', tags: { name: f.tags.name, ...place }, ...spot(at) });
    }
    for (const l of putBackTheCorners(lines)) elements.push({ type: 'way', tags: { highway: l.highway, name: l.name }, geometry: l.points.map(spot) });
  }
  return { elements };
}
