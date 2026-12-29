// A walk to a destination in a headless browser at 390 px: it ends on arrival, and nothing on the way speaks of time. A destination that is
// too far, or where you already stand, is refused. Saves from when a walk had an end time carry on.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/40-walk-to-a-destination.mjs <base url> <screenshot dir>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { streetsAround, steps } from './25-keep-to-the-streets.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [], errors = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));
const START = { lat: 40.7308, lon: -73.9973 }, PARK = { name: 'Madison Square Park', lat: 40.7420, lon: -73.9877 };
const TIMED = /to spare|minutes? late|\bearly\b|arrival time|Arrive by/i;

const phone = `(() => { const g = navigator.geolocation; g.watchPosition = (f) => { window.__w = f; return 1; }; g.clearWatch = () => {};
  if (window.speechSynthesis) { window.speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 0); window.speechSynthesis.cancel = () => {}; }
  window.__fix = (lat, lon) => window.__w && window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed: 1.4, heading: null }, timestamp: Date.now() }); })();`;
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
async function page(c = null) {
  if (!c) { c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await c.addInitScript(phone); await c.clock.install({ time: new Date(2026, 11, 18, 17, 0, 0) }); }
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE + '/'); await p.waitForSelector('.landing'); await p.click('[data-act=enter]');
  return p;
}
const trip = (p) => p.evaluate(() => window.__trip());
const fix = async (p, at) => { await p.evaluate((a) => window.__fix(a.lat, a.lon), at); await p.clock.runFor(5000); };
const between = (a, b, f) => ({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f });
async function pick(p, name) {
  if (await p.locator('[data-act=clearDest]').count()) await p.click('[data-act=clearDest]');
  await p.fill('#to-q', name);
  for (let i = 0; i < 60; i++) { await p.clock.runFor(100); if (await p.evaluate((n) => (document.querySelector('[data-act=pickDest]')?.innerText || '').startsWith(n), name)) break; await new Promise((r) => setTimeout(r, 150)); }
  await p.click('[data-act=pickDest]'); await p.waitForSelector('#to-dest');
}
// Walks from one place to another along the streets in steps of 10 m, five seconds each. Scenes met on the way are walked on from.
const town = streetsAround([START, PARK], 1000);
async function walk(p, from, to) {
  let said = '', screen = ''; const seen = new Set();
  for (const at of steps(from, town.to(from, to), 10)) {
    await fix(p, at);
    const now = await trip(p); screen = now.screen; if (screen === 'sighting') seen.add(now.sighting.thing); said += ` ${await p.innerText('#app')}`;
    if (screen === 'ended') break;
  }
  return { said, seen: [...seen], screen };
}

const p = await page();
await p.click('[data-act=runSetup]'); await p.click('[data-act=useLocation]'); await fix(p, START);
await pick(p, 'Yankee Stadium');
check('a destination over 8 km away is refused', /Too far to walk/.test(await p.innerText('#cannot-go')) && await p.locator('[data-act=toPace]').isDisabled());
await pick(p, 'Washington Square Park');
check('a destination where you stand is refused, or is far enough to walk to', (await p.locator('#cannot-go').count()) === 0 || /already here/.test(await p.innerText('#cannot-go')));
await pick(p, PARK.name);
check('no time is asked for', await p.locator('input[type=time]').count() === 0);
await p.click('[data-act=toPace]'); await p.click('[data-act=beginRun]');
await fix(p, START); await fix(p, between(START, PARK, 0.03)); await p.clock.runFor(20000);
await p.waitForSelector('.way');
const t = (await trip(p)).trip;
const w = await walk(p, between(START, PARK, 0.03), t.dest);
check('arriving ends the walk', w.screen === 'ended', w.screen);
check('things were seen on the way, and kept going past', w.seen.length > 1, w.seen.join(' '));
check('nothing on the way speaks of time', !TIMED.test(w.said), (w.said.match(TIMED) || [''])[0]);
await p.clock.runFor(3000); await p.screenshot({ path: join(SHOTS, 'arrived.png'), fullPage: true });

// Saves from before: one with a time, long past, and one loop.
for (const [name, loop] of [['a save with an end time long past', false], ['a saved loop', true]]) {
  const a = await page(); await a.click('[data-act=runSetup]'); await a.click('[data-act=useLocation]'); await fix(a, START);
  await a.click('[data-act=skipAddress]'); await a.click('[data-act=beginRun]'); await fix(a, START); await fix(a, between(START, PARK, 0.03)); await a.clock.runFor(20000); await a.waitForSelector('.way, .sighting');
  await a.evaluate(({ park, loop }) => {
    const key = Object.keys(localStorage).find((k) => { try { return !!JSON.parse(localStorage[k]).session; } catch { return false; } }), g = JSON.parse(localStorage[key]);
    g.session.trip = { dest: park, by: Date.now() - 86400000, setting: 1.4, legs: [], stops: [], slackLog: [], leg: null, direct: false, over: {}, gone: [], loop }; g.tripDraft = { dest: loop ? null : park, by: '18:30' };
    window.__old = [key, JSON.stringify(g)]; addEventListener('pagehide', () => localStorage.setItem(...window.__old));
  }, { park: PARK, loop });
  const b = a; await b.goto(BASE + '/'); await b.waitForSelector('.landing'); await b.click('[data-act=enter]'); await b.click('[data-act=resume]');
  await fix(b, between(START, PARK, 0.05)); await b.clock.runFor(8000);
  const s = await trip(b);
  check(`${name} carries on ${loop ? 'with no destination' : 'to its destination'}`, ['choose', 'sighting'].includes(s.screen) && (loop ? !s.trip && !!s.loose : s.trip.dest.name === PARK.name && s.trip.by === undefined && s.ways[0].thing === '@destination'), JSON.stringify(s).slice(0, 200));
}
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`); for (const b of bad) console.log('BAD', b); for (const o of ok) console.log('ok ', o);
process.exit(bad.length ? 1 : 0);
