// Cuts a New York City extract of OpenStreetMap into small static tiles of named streets, street corners and
// target places, so the phone needs no live map service, no key and no rate limit. Run it by hand, rarely:
//   npm run tiles -- streets.geojsonseq places.geojsonseq        (see README for the osmium steps that make them)
// Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).
import { createReadStream, writeFileSync, mkdirSync, rmSync, statSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';
import { cutTiles, encodeTile } from '../navigation/25-cut-the-map.js';
import { CELL, UNIT } from '../navigation/20-read-the-tiles.js';

async function* features(file) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) { const s = line.replace(/^\u001e/, '').trim(); if (s) yield JSON.parse(s); }
}
const collect = async (file) => { const out = []; for await (const f of features(file)) out.push(f); return out; };

export async function writeTiles(streetsFile, placesFile, outDir, note = {}) {
  const tiles = cutTiles(await collect(streetsFile), await collect(placesFile));
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  let bytes = 0;
  const index = [];
  for (const [key, t] of tiles) {
    if (!t.s.length && !t.p.length) continue;
    const text = JSON.stringify(encodeTile(key, t));
    writeFileSync(join(outDir, `${key}.json`), text);
    bytes += text.length;
    index.push(key);
  }
  writeFileSync(join(outDir, 'index.json'), JSON.stringify({ cell: CELL, unit: UNIT, kinds: PLACE_KINDS, tiles: index, ...note }));
  return { tiles: index.length, bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [streets, places] = process.argv.slice(2);
  if (!streets || !places) { console.error('usage: npm run tiles -- streets.geojsonseq places.geojsonseq'); process.exit(2); }
  const out = join(dirname(fileURLToPath(import.meta.url)), 'tiles');
  const r = await writeTiles(streets, places, out, { source: 'Geofabrik New York extract (OpenStreetMap), cut to New York City', licence: 'ODbL', credit: '© OpenStreetMap contributors', cut: new Date().toISOString().slice(0, 10) });
  const gz = readdirSync(out).reduce((n, f) => n + statSync(join(out, f)).size, 0);
  console.log(`${r.tiles} tiles, ${(r.bytes / 1e6).toFixed(1)} MB of JSON (${(gz / 1e6).toFixed(1)} MB on disk), in ${out}`);
}
