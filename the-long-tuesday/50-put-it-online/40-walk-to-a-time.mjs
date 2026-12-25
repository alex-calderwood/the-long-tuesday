// Simulated walks with a destination and an arrive-by time, in a headless browser at 390 px, on a fake clock.
// The walker follows the streets (its own shortest route over the tiles' streets, never a straight line), waits at
// lights, stops at each place for the time the beat takes to say, and records what happened.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/40-walk-to-a-time.mjs <base url> <out dir> [walks]
// walks: generous,tight,slowdown,impossible,nodest,oldsave,speed,loop (default: all). Writes <out dir>/walks.json and screenshots.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { decodeTile, mergeTiles } from '../35-find-your-way/20-read-the-tiles.js';
import { distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';
import { buildNetwork, snap, tilesInBox } from '../37-get-there-on-time/20-measure-the-streets.js';
import { margin } from '../37-get-there-on-time/30-budget-the-time.js';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, OUT, only = 'generous,tight,slowdown,impossible,nodest,oldsave,speed,loop,shots'] = process.argv.slice(2);
const SHOTS = join(OUT, 'screens');
mkdirSync(SHOTS, { recursive: true });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tilesDir = join(root, '60-map-the-city', 'tiles');
const known = new Set(JSON.parse(readFileSync(join(tilesDir, 'index.json'), 'utf8')).tiles);
const tile = (k) => (known.has(k) ? decodeTile(JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'))) : { streets: [], corners: [], places: [] });

const START = { lat: 40.7308, lon: -73.9973 }; // Washington Square
const DEST_QUERY = 'Madison Square Park';
const T0 = new Date(2026, 11, 18, 17, 0, 0).getTime();
const FIX_EVERY = 5; // seconds between readings
const LIGHT_EVERY = 250, LIGHT_WAIT = 15; // a wait at a light every 250 m of walking
const mmss = (s) => `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.round(Math.abs(s)) % 60).padStart(2, '0')}`;

// ---- the walker's own map and route finding ----
const net = buildNetwork(mergeTiles(tilesInBox([START, { lat: 40.7420, lon: -73.9877 }], 3500).map(tile)));
// The walker's own shortest route: from where it stands along its street, to where the target meets its street.
function route(from, to) {
  const a = snap(net, from), b = snap(net, to);
  const at = (sn) => ({ lat: net.lat[sn.a] + (net.lat[sn.b] - net.lat[sn.a]) * sn.t, lon: net.lon[sn.a] + (net.lon[sn.b] - net.lon[sn.a]) * sn.t });
  if (a.k === b.k) return { points: [from, at(a), at(b), to], meters: a.meters + Math.abs(a.t - b.t) * a.len + b.meters };
  const dist = new Float64Array(net.count).fill(Infinity); const prev = new Int32Array(net.count).fill(-1);
  dist[a.a] = a.t * a.len; dist[a.b] = Math.min(dist[a.b], (1 - a.t) * a.len);
  const heap = [[dist[a.a], a.a], [dist[a.b], a.b]];
  while (heap.length) {
    let m = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i; // small graph, simple heap
    const [d, u] = heap[m]; heap[m] = heap[heap.length - 1]; heap.pop();
    if (d > dist[u]) continue;
    const adj = net.adj[u];
    for (let k = 0; k < adj.length; k += 2) { const v = adj[k], nd = d + adj[k + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; heap.push([nd, v]); } }
  }
  const viaA = dist[b.a] + b.t * b.len, viaB = dist[b.b] + (1 - b.t) * b.len;
  const pts = []; for (let u = viaA <= viaB ? b.a : b.b; u >= 0; u = prev[u]) pts.push({ lat: net.lat[u], lon: net.lon[u] });
  pts.reverse();
  return { points: [from, at(a), ...pts, at(b), to], meters: a.meters + Math.min(viaA, viaB) + b.meters };
}
const pointAlong = (pts, m) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distanceMeters(pts[i], pts[i + 1]);
    if (m <= d) { const f = d ? m / d : 0; return { lat: pts[i].lat + (pts[i + 1].lat - pts[i].lat) * f, lon: pts[i].lon + (pts[i + 1].lon - pts[i].lon) * f }; }
    m -= d;
  }
  return pts.at(-1);
};

const pretendPhone = `(() => {
  window.__geo = 0; window.__w = null;
  const g = navigator.geolocation;
  g.watchPosition = (ok) => { window.__geo++; window.__w = ok; return 1; };
  g.clearWatch = () => {};
  window.__said = [];
  if (window.speechSynthesis) window.speechSynthesis.speak = (u) => window.__said.push(u.text);
  window.__fix = (lat, lon, speed, accuracy = 8) => window.__w && window.__w({ coords: { latitude: lat, longitude: lon, accuracy, speed, heading: null }, timestamp: Date.now() });
})();`;

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const results = {};
const errors = [];

async function newPage(width = 390, oldSave = null) {
  const c = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce' });
  await c.addInitScript(pretendPhone);
  if (oldSave) await c.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('running-story-game', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(oldSave));
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && p.errors.push(m.text()));
  await p.clock.install({ time: T0 });
  return p;
}
const now = (p) => p.evaluate(() => Date.now());
const fix = (p, pos, speed) => p.evaluate(([a, s]) => window.__fix(a.lat, a.lon, s), [pos, speed]);
const tripState = (p) => p.evaluate(() => window.__trip());

// Let the clock run a second at a time until the game has moved on by itself. Returns the seconds it took.
async function untilScreen(p, screen) {
  let s = 0;
  for (; s < 300 && (await p.evaluate(() => window.__trip().screen)) !== screen; s++) await p.clock.runFor(1000);
  return s;
}
// From the landing page to the run setup with location on, at the start.
async function toSetup(p) {
  await p.goto(BASE + '/'); await p.waitForSelector('.landing');
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
  await p.check('input[name=pace][value="1.4"]');
  await p.click('[data-act=useLocation]');
  await fix(p, START, 0);
  await p.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
}
async function setTrip(p, minutes) {
  await p.fill('#to-q', DEST_QUERY);
  await p.clock.runFor(300);
  await p.waitForSelector('[data-act=pickDest]');
  await p.click('[data-act=pickDest][data-i="0"]');
  await p.waitForSelector('#to-dest');
  const by = new Date(T0 + minutes * 60000);
  const hhmm = `${String(by.getHours()).padStart(2, '0')}:${String(by.getMinutes()).padStart(2, '0')}`;
  await p.fill('input[data-set=by]', hhmm);
  await p.dispatchEvent('input[data-set=by]', 'change');
  await p.waitForFunction(() => { const v = document.getElementById('to-verdict'); return v && v.textContent && !/Finding|Waiting|By when/.test(v.textContent); });
  return { by: by.getTime(), verdict: await p.textContent('#to-verdict') };
}
// A time and no destination: the walk is a loop back to where it starts (release s3i).
async function setTimeOnly(p, minutes) {
  const by = new Date(T0 + minutes * 60000);
  const hhmm = `${String(by.getHours()).padStart(2, '0')}:${String(by.getMinutes()).padStart(2, '0')}`;
  await p.fill('input[data-set=by]', hhmm);
  await p.dispatchEvent('input[data-set=by]', 'change');
  await p.waitForFunction(() => { const v = document.getElementById('to-verdict'); return v && v.textContent && !/Finding|Waiting|By when/.test(v.textContent); });
  return { by: by.getTime(), verdict: await p.textContent('#to-verdict') };
}
async function begin(p) {
  await p.click('[data-act=beginRun]');
  await untilScreen(p, 'choose'); // the opening is told; the ways follow by themselves
  await p.waitForSelector('.way');
}

// Walk the streets to a point at `speed` m/s (or speedAt(seconds walked so far in this walk)), giving readings.
// Returns 'found', 'ended' or 'changed' (the way was taken away) and the meters walked.
async function walkTo(p, from, target, speedAt, walk) {
  const r = route(from, target.pos);
  let m = 0, sinceLight = 0, pos = from;
  while (m < r.meters) {
    const v = speedAt(walk.seconds);
    let step = v * FIX_EVERY;
    if (sinceLight + step >= LIGHT_EVERY) { step = LIGHT_EVERY - sinceLight; }
    m = Math.min(r.meters, m + step); sinceLight += step;
    const secs = Math.max(1, Math.round(step / v));
    await p.clock.runFor(secs * 1000); walk.seconds += secs;
    pos = pointAlong(r.points, m); walk.meters += step;
    await fix(p, pos, v);
    if (sinceLight >= LIGHT_EVERY) { sinceLight = 0; await p.clock.runFor(LIGHT_WAIT * 1000); walk.seconds += LIGHT_WAIT; await fix(p, pos, 0); }
    const screen = await p.evaluate(() => window.__trip().screen);
    if (screen !== 'choose') return { how: screen, pos };
    if (target.thing) { const ways = (await tripState(p)).ways; if (!ways.some((w) => w.thing === target.thing)) return { how: 'changed', pos }; }
  }
  await fix(p, target.pos, 0); await p.clock.runFor(1000);
  return { how: await p.evaluate(() => window.__trip().screen), pos: target.pos };
}

// A whole walk: pick a way each round by `choose`, walk to it along streets, stop for the narration, go on.
async function playWalk(p, { choose, speedAt, name, shotAt = 2, rounds = Number(process.env.ROUNDS) || 40 }) {
  const walk = { meters: 0, seconds: 0, legs: 0, slackAtLegStart: [], ways: [] };
  let pos = START;
  for (let round = 1; round <= rounds; round++) {
    await p.waitForFunction(() => { const t = window.__trip(); return t.screen !== 'choose' || t.ways.length; });
    const st = await tripState(p);
    if (st.screen === 'ended') break;
    const trip = st.trip;
    if (trip && trip.slackLog.length) walk.slackAtLegStart.push(trip.slackLog.at(-1).slack);
    walk.ways.push(st.ways.map((w) => w.name));
    (walk.tripLines ||= []).push(await p.evaluate(() => { const e = document.getElementById('trip'); return e ? e.textContent : null; }));
    if (round === shotAt) {
      await p.screenshot({ path: join(SHOTS, `${name}-walking-390.png`) });
    }
    const w = choose(st.ways);
    const m0 = walk.meters, s0 = walk.seconds, from = pos;
    const res = await walkTo(p, pos, { thing: w.thing, pos: { lat: w.lat, lon: w.lon } }, speedAt, walk);
    pos = res.pos;
    (walk.legLog ||= []).push({ to: w.name, walked: Math.round(walk.meters - m0), seconds: walk.seconds - s0, from, at: pos, target: { lat: w.lat, lon: w.lon }, how: res.how });
    if (res.how === 'changed') { round--; continue; }
    if (res.how === 'ended') break;
    if (res.how === 'found') {
      walk.legs++;
      // Standing there, the next ways come by themselves.
      walk.seconds += await untilScreen(p, 'choose');
      await fix(p, pos, 0);
    }
  }
  return walk;
}

const placeFirst = (ways) => ways.find((w) => w.thing !== '@destination') || ways[0];
// The most roundabout: the place furthest from the destination, so the walk is pushed to spend its slack.
const roundabout = (dest) => (ways) => { const places = ways.filter((w) => w.thing !== '@destination'); return places.sort((a, b) => distanceMeters(b, dest) - distanceMeters(a, dest))[0] || ways[0]; };

async function destWalk(name, minutes, speedAt, chooseFor) {
  const p = await newPage();
  await toSetup(p);
  const t = await setTrip(p, minutes);
  await p.screenshot({ path: join(SHOTS, `${name}-setup-390.png`), fullPage: true });
  await begin(p);
  const dest = (await tripState(p)).trip.dest;
  const direct = route(START, dest).meters;
  const walk = await playWalk(p, { choose: chooseFor(dest), speedAt, name });
  const end = await now(p);
  const st = await tripState(p);
  const ended = await p.innerText('#app');
  const r = { verdict: t.verdict, directMeters: Math.round(direct), walkedMeters: Math.round(walk.meters), legs: walk.legs, arrive: mmss((end - T0) / 1000), deadline: mmss((t.by - T0) / 1000), spareSeconds: Math.round((t.by - end) / 1000), slackAtLegStart: walk.slackAtLegStart, tripLines: walk.tripLines, legLog: walk.legLog, waysEachRound: walk.ways, endedLine: (ended.match(/Here [^\n]*/i) || [''])[0], said: (await p.evaluate(() => window.__said)).filter((x) => /Straight|late/.test(x)), trip: { legs: st.trip.legs, stops: st.trip.stops, lateBy: st.trip.lateBy, direct: st.trip.direct }, errors: p.errors };
  await p.screenshot({ path: join(SHOTS, `${name}-ended-390.png`), fullPage: true });
  await p.context().close();
  return r;
}

const run = only.split(',');
async function loopWalk(name, minutes, chooseFor) {
  const p = await newPage();
  await toSetup(p);
  const t = await setTimeOnly(p, minutes);
  await p.screenshot({ path: join(SHOTS, `${name}-setup-390.png`), fullPage: true });
  await begin(p);
  const first = await tripState(p);
  const walk = await playWalk(p, { choose: chooseFor, speedAt: () => 1.4, name });
  const end = await now(p);
  const st = await tripState(p);
  const last = walk.legLog.at(-1);
  const r = { verdict: t.verdict, loop: !!(first.trip && first.trip.loop), destName: first.trip && first.trip.dest.name, waysAtStart: first.ways.map((w) => w.name), legs: walk.legs, depth: walk.ways.length, waysEachRound: walk.ways.map((w) => w.length), arrive: mmss((end - T0) / 1000), deadline: mmss((t.by - T0) / 1000), spareSeconds: Math.round((t.by - end) / 1000), endScreen: st.screen, endedWithinMetersOfStart: Math.round(distanceMeters(last.at, START)), lastWay: last.to };
  await p.screenshot({ path: join(SHOTS, `${name}-ended-390.png`), fullPage: true });
  await p.context().close();
  return r;
}
if (run.includes('loop')) results.loop = await loopWalk('loop', 40, (ways) => ways.find((w) => w.thing !== '@destination') || ways[0]);
const constant = (v) => () => v;
if (run.includes('generous')) results.generous = await destWalk('generous', 50, constant(1.4), roundabout);
if (run.includes('tight')) results.tight = await destWalk('tight', 28, constant(1.4), () => placeFirst);
if (run.includes('slowdown')) results.slowdown = await destWalk('slowdown', 45, (s) => (s < 10 * 60 ? 1.5 : 1.1), roundabout);
if (run.includes('impossible')) {
  const p = await newPage();
  await toSetup(p);
  const t = await setTrip(p, 10);
  await p.screenshot({ path: join(SHOTS, 'impossible-setup-390.png'), fullPage: true });
  await begin(p);
  const first = await tripState(p);
  const walk = await playWalk(p, { choose: (w) => w[0], speedAt: constant(1.4), name: 'impossible', shotAt: 1 });
  const line = await p.innerText('#app');
  results.impossible = { verdict: t.verdict, beginDisabled: false, waysAtStart: first.ways.map((w) => w.name), legs: walk.legs, walkedMeters: Math.round(walk.meters), arrive: mmss(walk.seconds), deadline: '10:00', lateBy: (await tripState(p)).trip.lateBy, endedLine: (line.match(/Here [^\n]*/i) || [''])[0], said: (await p.evaluate(() => window.__said)).filter((x) => /Straight|late/.test(x)), walkingLine: walk.tripLines, errors: p.errors };
  await p.context().close();
}
if (run.includes('nodest')) {
  const p = await newPage();
  await toSetup(p);
  await begin(p);
  const st = await tripState(p);
  const html = await p.innerHTML('#app');
  const walk = await playWalk(p, { choose: (w) => w[0], speedAt: constant(1.4), name: 'nodest', shotAt: 99, rounds: 3 });
  results.nodest = { trip: st.trip || null, tripLineShown: /id="trip"/.test(html), waysAtStart: st.ways.map((w) => w.name), legsPlayed: walk.legs, errors: p.errors };
  await p.context().close();
}
if (run.includes('oldsave')) {
  // A game as 9c48d36 kept it: run mode, phone location, one beat done, choosing the next.
  const story = JSON.parse(readFileSync(join(root, 'dist', 'story.json'), 'utf8'));
  const first = story.stories.find((s) => !s.loose).beats[0];
  const old = { settings: { pace: 1.4, stretch: 60, source: 'gps', dumbbells: 2, setupPlayers: ['Player 1'] }, muted: false, mode: 'run', session: { mode: 'run', phase: 'choose', round: 2, players: [], nextPlayer: 1, done: [{ key: first.key, story: story.stories.find((s) => !s.loose).id, n: 1, level: 'success', round: 1 }], offer: [], current: null, last: null, ending: null, flags: [], log: [{ round: 1, at: 60000, kind: 'beat', key: first.key, level: 'success', place: 'green', with: first.with || [], sets: [] }], startedAt: T0 - 600000, goals: { current: null, log: [], timer: null, promises: null, payoff: null } } };
  const p = await newPage(390, old);
  await p.goto(BASE + '/'); await p.waitForSelector('.landing');
  await p.click('[data-act=enter]');
  const home = await p.innerText('#app');
  await p.click('[data-act=resume]');
  await fix(p, START, 0);
  await p.waitForSelector('.way');
  const st = await tripState(p);
  results.oldsave = { continueShown: /Continue your walk/i.test(home), waysAfterResume: st.ways.map((w) => w.name), trip: st.trip || null, errors: p.errors };
  await p.context().close();
}
if (run.includes('speed')) {
  // The largest box one trip loads (MAX_TILES), network and one shortest-path pass, CPU slowed 4 times.
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.landing');
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  results.speed = await p.evaluate(async () => {
    const m = await import('./37-get-there-on-time/20-measure-the-streets.js');
    const t = await import('./35-find-your-way/20-read-the-tiles.js');
    const { MAX_TILES } = await import('./40-show-the-game/75-route-the-trip.js');
    const idx = new Set((await (await fetch('./map/index.json')).json()).tiles);
    // an 8 km trip, Washington Square to Harlem, with the widest room to wander that fits in MAX_TILES
    const a = { lat: 40.7308, lon: -73.9973 }, b = { lat: 40.7968, lon: -73.9497 };
    let pad = 4000; let keys = m.tilesInBox([a, b], pad);
    while (keys.length > MAX_TILES && pad > 300) { pad = Math.round(pad * 0.8); keys = m.tilesInBox([a, b], pad); }
    const tiles = await Promise.all(keys.filter((k) => idx.has(k)).map(async (k) => t.decodeTile(await (await fetch(`./map/${k}.json`)).json())));
    const data = t.mergeTiles(tiles);
    const t0 = performance.now(); const net = m.buildNetwork(data); const t1 = performance.now();
    const field = m.distanceField(net, b); const t2 = performance.now();
    return { straightMeters: Math.round(m.fallbackMeters(a, b) / 1.3 / Math.SQRT2 - 200 / 1.3 / Math.SQRT2), tilesInBox: keys.length, tilesLoaded: tiles.length, points: net.count, buildMs: Math.round(t1 - t0), fieldMs: Math.round(t2 - t1), streetMetersToStart: Math.round(m.streetMeters(net, field, a)) };
  });
  await p.context().close();
}

if (run.includes('shots')) {
  // The setup and the walking screen with a destination and time to spare, at 390 px and 1280 px.
  for (const width of [390, 1280]) {
    const p = await newPage(width);
    await toSetup(p);
    await setTrip(p, 45);
    await p.screenshot({ path: join(SHOTS, `setup-${width}.png`), fullPage: true });
    await begin(p);
    await p.clock.runFor(2000);
    await p.screenshot({ path: join(SHOTS, `walking-${width}.png`), fullPage: true });
    results[`shots${width}`] = { tripLine: await p.textContent('#trip'), tones: await p.evaluate(() => { const set = new Set(); for (const el of document.querySelectorAll('body, body *')) { const st = getComputedStyle(el); for (const v of [st.color, st.backgroundColor]) if (v && !/rgba\(0, 0, 0, 0\)|transparent/.test(v)) set.add(v); } return [...set]; }), errors: p.errors };
    await p.context().close();
  }
}

await browser.close();
writeFileSync(join(OUT, 'walks.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, (k, v) => (k === 'waysEachRound' ? undefined : v), 2));
