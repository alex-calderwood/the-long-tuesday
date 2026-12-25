// Release s3b in a headless browser at 390 px with a pretend phone: the screen with three ways where there is plenty around,
// the screen that needed a wider search, and a street address typed into "To" (Photon answered from the saved fixture, no network).
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/50-show-three-ways.mjs <base url> <screenshot dir>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(readFileSync(join(root, '37-get-there-on-time/12-look-up-the-address.fixture.json'), 'utf8'));
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

const phone = `(() => { window.__w = null; const g = navigator.geolocation;
  g.watchPosition = (f) => { window.__w = f; return 1; }; g.clearWatch = () => {};
  window.__fix = (lat, lon) => window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed: 0, heading: null }, timestamp: Date.now() }); })();`;
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
async function open(start, photon) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.addInitScript(phone);
  const p = await c.newPage();
  p.errors = []; p.asked = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.route('**/api/geocode*', (r) => { const u = new URL(r.request().url()); p.asked.push(u.search); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fixture[u.searchParams.get('q')] || { features: [] }) }); });
  await p.goto(BASE + '/'); await p.waitForSelector('.landing');
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
  await p.check('input[name=source][value=gps]');
  await p.click('[data-act=useLocation]');
  await p.evaluate((s) => window.__fix(s.lat, s.lon), start);
  await p.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
  return p;
}
async function ways(start, file) {
  const p = await open(start);
  await p.click('[data-act=beginRun]'); await p.click('[data-act=begin]');
  await p.waitForSelector('text=Finding you');
  await p.evaluate((s) => window.__fix(s.lat, s.lon), start);
  await p.waitForSelector('.way');
  const n = await p.locator('.way').count();
  const far = await p.locator('.way').allInnerTexts();
  await p.screenshot({ path: join(SHOTS, file), fullPage: true });
  return { n, far, errors: p.errors };
}
const wsp = await ways({ lat: 40.7308, lon: -73.9973 }, 'r1-three-ways-washington-square.png');
check('Washington Square shows three ways', wsp.n === 3, wsp.far.join(' / ').replace(/\n/g, ' '));
const wide = await ways({ lat: 40.8050, lon: -73.8550 }, 'r1-three-ways-wider-search.png');
check('College Point (nothing suitable inside 700 m) still shows three ways', wide.n === 3, wide.far.join(' / ').replace(/\n/g, ' '));

const p = await open({ lat: 40.7308, lon: -73.9973 });
await p.fill('#to-q', '490 Riverside Drive');
await p.waitForSelector('[data-act=pickDest]', { timeout: 5000 });
const shown = await p.locator('[data-act=pickDest]').allInnerTexts();
check('an address finds the address', shown[0].toLowerCase() === '490 riverside drive, morningside heights', shown.join(' | '));
check('only the address text left the phone, to the game\'s own /api/geocode', p.asked.length === 1 && [...new URL('https://x/' + p.asked[0]).searchParams.keys()].sort().join() === 'q' && !p.asked[0].includes('40.7308') && !p.asked[0].includes('73.9973'), p.asked.join(' '));
await p.screenshot({ path: join(SHOTS, 'r1-address-lookup.png'), fullPage: true });
check('no page errors', p.errors.length === 0 && wsp.errors.length === 0 && wide.errors.length === 0, [...p.errors, ...wsp.errors, ...wide.errors].join(' | '));
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`); for (const b of bad) console.log('BAD', b); for (const o of ok) console.log('ok ', o);
process.exit(bad.length ? 1 : 0);
