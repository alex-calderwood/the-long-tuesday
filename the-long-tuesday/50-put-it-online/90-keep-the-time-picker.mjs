// Choosing a time on a phone used to close the picker at once. A re-draw of the setup screen replaces the
// time field, and a phone closes its picker when its field disappears. This opens the picker (focus), makes the game re-draw
// (a destination verdict, a new location reading), and checks the same field is still there and still has focus.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/90-keep-the-time-picker.mjs <base url>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(readFileSync(join(root, '37-get-there-on-time/12-look-up-the-address.fixture.json'), 'utf8'));
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));
const phone = `(() => { window.__w = null; const g = navigator.geolocation;
  g.watchPosition = (f) => { window.__w = f; return 1; }; g.clearWatch = () => {};
  window.__fix = (lat, lon) => window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed: 0, heading: null }, timestamp: Date.now() }); })();`;
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await c.addInitScript(phone);
const p = await c.newPage();
p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
await p.route('**/api/geocode*', (r) => { const u = new URL(r.request().url()); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fixture[u.searchParams.get('q')] || { features: [] }) }); });
await p.goto(BASE + '/'); await p.waitForSelector('.landing');
await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
await p.check('input[name=source][value=gps]'); await p.click('[data-act=useLocation]');
await p.evaluate(() => window.__fix(40.7308, -73.9973));
await p.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
await p.fill('#to-q', '490 Riverside Drive');
await p.waitForSelector('[data-act=pickDest]'); await p.click('[data-act=pickDest]');
await p.waitForSelector('input[data-set=by]');

// The picker is open: its field has focus. Pick a time (change fires), then a new location reading arrives.
await p.focus('input[data-set=by]');
await p.evaluate(() => { window.__timeField = document.querySelector('input[data-set=by]'); });
const later = new Date(Date.now() + 90 * 60000); const hhmm = `${String(later.getHours()).padStart(2, '0')}:${String(later.getMinutes()).padStart(2, '0')}`;
await p.fill('input[data-set=by]', hhmm);
await p.evaluate(() => window.__fix(40.7309, -73.9974));
await p.waitForTimeout(1500);
const same = await p.evaluate(() => ({ connected: window.__timeField.isConnected, focused: document.activeElement === window.__timeField, value: window.__timeField.value }));
check('the time field is still the same field after a time is picked and a new reading arrives', same.connected, JSON.stringify(same));
check('and it still has focus (the picker stays open)', same.focused);
check('and it still holds the time picked', same.value === hhmm, `${same.value} vs ${hhmm}`);

// While it is open, the verdict and Begin already follow the time chosen (typing a time on a desktop leaves the field focused).
const live = (await p.locator('#to-verdict').innerText()).trim();
check('while the picker is open the verdict already follows the time', live.length > 0 && live !== 'By when?', live);

// When the picker closes, the screen catches up: the verdict for the time shows.
await p.locator('h2').first().click(); // a tap elsewhere, as closing the picker does
await p.waitForTimeout(800);
const verdict = (await p.locator('#to-verdict').innerText()).trim();
check('after the picker closes the verdict is up to date', verdict.length > 0 && verdict !== 'By when?', verdict);
check('the time is kept after the redraw', (await p.inputValue('input[data-set=by]')) === hhmm);
check('no page errors', p.errors.length === 0, p.errors.join(' | '));
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`);
for (const m of ok) console.log('ok  ', m);
for (const m of bad) console.log('FAIL', m);
process.exit(bad.length ? 1 : 0);
