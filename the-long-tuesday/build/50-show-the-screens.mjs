// Pictures of the screens at 390 px and at 1280 px: the setup, an address typed into "To" (answered from the saved fixture, no network),
// picking a place on the map, the settings and the credits, and a walk that starts with one destination.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/50-show-the-screens.mjs <base url> <screenshot dir>
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(readFileSync(join(root, 'trip/12-look-up-the-address.fixture.json'), 'utf8'));
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

const phone = `(() => { window.__w = null; const g = navigator.geolocation;
  g.watchPosition = (f) => { window.__w = f; return 1; }; g.clearWatch = () => {}; if (window.speechSynthesis) { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel = () => {}; }
  window.__fix = (lat, lon) => window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed: 0, heading: null }, timestamp: Date.now() }); })();`;
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
async function open(start, width = 390) {
  const c = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: width < 600, hasTouch: width < 600 });
  await c.addInitScript(phone);
  const p = await c.newPage();
  p.errors = []; p.asked = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.route('**/api/geocode*', (r) => { const u = new URL(r.request().url()); p.asked.push(u.search); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fixture[u.searchParams.get('q')] || { features: [] }) }); });
  await p.goto(BASE + '/'); await p.waitForSelector('.landing');
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
  await p.click('[data-act=useLocation]');
  await p.evaluate((s) => window.__fix(s.lat, s.lon), start);
  await p.waitForSelector('.find');
  return p;
}
// From the address step, back through the location step to the start page.
const goHome = async (p) => { await p.click('[data-act=runSetup]'); await p.click('[data-act=home]'); };

const p = await open({ lat: 40.7308, lon: -73.9973 });
await p.fill('#to-q', '490 Riverside Drive');
await p.waitForSelector('[data-act=pickDest]', { timeout: 5000 });
const shown = await p.locator('[data-act=pickDest]').allInnerTexts();
check('an address finds the address', shown[0].toLowerCase() === '490 riverside drive, morningside heights', shown.join(' | '));
check('only the address and a rough position left the phone, to the game\'s own /api/geocode', p.asked.length === 1 && [...new URL('https://x/' + p.asked[0]).searchParams.keys()].sort().join() === 'near,q' && !p.asked[0].includes('40.7308') && !p.asked[0].includes('73.9973'), p.asked.join(' '));
await p.screenshot({ path: join(SHOTS, 'address.png'), fullPage: true });
await p.fill('#to-q', 'Madison Square Park');
await p.waitForFunction(() => /^Madison Square Park/.test(document.querySelector('[data-act=pickDest]')?.innerText || ''));
await p.click('[data-act=pickDest]');
await p.waitForSelector('#to-dest');
check('nothing asks for a time', !/By|to spare/.test(await p.innerText('#app')) && await p.locator('input[type=time]').count() === 0);
await p.screenshot({ path: join(SHOTS, 'setup-destination.png'), fullPage: true });
await p.click('[data-act=toPace]'); await p.click('[data-act=beginRun]');
await p.waitForSelector('.way');
check('the opening is on the screen that says where to go', /It is Tuesday/.test(await p.innerText('#app')));
const cards = await p.evaluate(() => window.__trip().ways.map((w) => w.thing));
check('a walk with a destination starts with that one place', cards.length === 1 && cards[0] === '@destination', cards.join(' '));
await p.screenshot({ path: join(SHOTS, 'one-destination.png'), fullPage: true });

const h = await open({ lat: 40.7308, lon: -73.9973 }); await goHome(h); await h.waitForTimeout(600);
await h.goto(BASE + '/'); await h.click('.bottom-bar [data-act=credits]'); await h.waitForSelector('.makers'); await h.click('[data-act=backFromCredits]');
check('the opening page links to the credits, and Back returns to it', await h.waitForSelector('.landing').then(() => true, () => false));
await h.click('[data-act=enter]'); await h.waitForTimeout(600);
check('the start page shows the logo', await h.locator('h1.name svg.logo').count() === 1);
await h.goto(BASE + '/'); await h.waitForSelector('.landing'); await h.screenshot({ path: join(SHOTS, 'landing.png'), fullPage: true });
const wide = await (await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 844 } })).newPage(); await wide.goto(BASE + '/'); await wide.waitForSelector('.landing'); await wide.screenshot({ path: join(SHOTS, 'landing-1280.png') });
const errors = [...p.errors, ...h.errors];
for (const width of [390, 1280]) {
  const q = await open({ lat: 40.7308, lon: -73.9973 }, width);
  const picture = (name) => q.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
  await goHome(q); await q.waitForTimeout(600); await picture('home'); await q.click('[data-act=runSetup]'); await q.waitForTimeout(600);
  await picture('setup');
  await q.click('[data-act=useLocation]'); await q.evaluate(() => window.__fix(40.7308, -73.9973)); await q.waitForSelector('.find');
  await q.click('[data-act=settings]'); await q.waitForTimeout(150); await picture('settings-moving'); await q.waitForTimeout(700); await picture('settings');
  const was = await q.getAttribute('[data-act=music]', 'aria-pressed');
  await q.click('[data-act=music]'); await q.waitForTimeout(80); await picture('settings-switch');
  check(`the music switch turns (${width})`, (await q.getAttribute('[data-act=music]', 'aria-pressed')) !== was);
  await q.click('[data-act=credits]'); await picture('credits');
  check(`credits name both developers and RiTa (${width})`, /(Alex\s+Calderwood[\s\S]*Eric\s+Bolton|Eric\s+Bolton[\s\S]*Alex\s+Calderwood)[\s\S]*Daniel C\. Howe[\s\S]*How it was made[\s\S]*Inspiration[\s\S]*Collyer brothers[\s\S]*Build/.test(await q.innerText('#app')));
  await q.click('[data-act=backFromCredits]'); await q.click('[data-act=backFromSettings]');
  check(`back from the settings is where you were (${width})`, await q.locator('#to-q').count() === 1);
  await q.click('[data-act=skipAddress]'); await q.click('[data-act=beginRun]'); await q.waitForTimeout(200);
  await q.evaluate(() => window.__fix(40.7311, -73.9973)); await q.waitForTimeout(300); await q.evaluate(() => window.__fix(40.7313, -73.9973));
  await q.waitForSelector('.way'); await picture('loose-direction');
  check(`with no destination there is one direction (${width})`, await q.locator('.way').count() === 1 && await q.evaluate(() => !!window.__trip().loose));
  check(`no sideways scroll (${width})`, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  errors.push(...q.errors);
}
check('no page errors', errors.length === 0, errors.join(' | '));
// Everybody else sees the pages change: covered first, then drawn, then uncovered.
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  const q = await c.newPage();
  await q.goto(BASE); await q.waitForSelector('[data-act=enter]');
  const seen = await q.evaluate(() => new Promise((done) => {
    const app = document.getElementById('app'), was = app.innerHTML, from = performance.now();
    let shown = 0, drawn = 0, gone = 0;
    const look = () => {
      const now = performance.now() - from, over = !!document.querySelector('.mv');
      if (over && !shown) shown = now;
      if (!drawn && app.innerHTML !== was) drawn = now;
      if (shown && !over && !gone) gone = now;
      if (gone || now > 4000) done({ shown, drawn, gone }); else requestAnimationFrame(look);
    };
    document.querySelector('[data-act=enter]').click(); look();
  }));
  check('the start page is covered before the next one is drawn, and it can be seen', seen.drawn - seen.shown > 300 && seen.gone - seen.drawn > 300, JSON.stringify(seen));
  await c.close();
}
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`); for (const b of bad) console.log('BAD', b); for (const o of ok) console.log('ok ', o);
process.exit(bad.length ? 1 : 0);
