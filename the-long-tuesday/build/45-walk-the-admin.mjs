// Plays the simulated walk in one tab and reads /admin in another, against a running copy of the game. The clock of both is a stand-in.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/45-walk-the-admin.mjs <base url> <screenshot dir>
import { mkdirSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', permissions: ['geolocation'], geolocation: { latitude: 40.7308, longitude: -73.9973 } });
await context.addInitScript(() => { if (window.speechSynthesis) { window.speechSynthesis.speak = () => {}; window.speechSynthesis.cancel = () => {}; } });
const errors = [], outside = [];
context.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) outside.push(r.url()); });
await context.clock.install();
// Let both pages' clock run until something is true, for at most so many seconds of it.
const until = async (page, test, arg, most = 120) => {
  for (let s = 0; s < most; s++) { if (await page.evaluate(test, arg)) return; await context.clock.runFor(1000); }
  throw new Error(`not in ${most} seconds: ${test}`);
};
const newPage = async () => {
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
  return p;
};

const admin = await newPage();
await admin.addInitScript(() => { window.__writes = 0; for (const f of ['setItem', 'removeItem', 'clear']) { const real = Storage.prototype[f]; Storage.prototype[f] = function (...a) { window.__writes++; return real.apply(this, a); }; } });
await admin.goto(`${BASE}/admin/`);
await admin.waitForSelector('#storylets details[data-state]', { state: 'attached' });
await admin.waitForSelector('#map .streets');
const count = (sel) => admin.locator(sel).count();
const words = (sel) => admin.locator(sel).innerText();
const inState = (state) => count(`#storylets details[data-state="${state}"]`);
const wide = () => admin.evaluate(() => document.documentElement.scrollWidth);
const shoot = async (name) => {
  for (const [w, h] of [[390, 844], [1280, 900]]) {
    await admin.setViewportSize({ width: w, height: h });
    await admin.waitForTimeout(500);
    check(`${name}: no sideways scroll at ${w}`, (await wide()) <= w, `${await wide()}`);
    await admin.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
    await admin.screenshot({ path: `${SHOTS}/${name}-${w}-top.png` });
    await admin.locator('#map-part').screenshot({ path: `${SHOTS}/${name}-${w}-map.png` });
  }
  await admin.setViewportSize({ width: 390, height: 844 });
};

check('no game: it says so', /No game is saved/.test(await words('#now')));
check('no game: nothing is active or played', (await inState('active')) + (await inState('played')) === 0);
check('no game: some storylets are available', (await inState('available')) > 0);
check('no game: the neighborhood has places', (await count('#map [data-around]')) > 0, `${await count('#map [data-around]')}`);
check('no game: no path', (await count('#map #path')) === 0);
await admin.locator('#map [data-around]').first().dispatchEvent('click');
check('no game: a tapped place says what it could hold', /It could hold/.test(await words('#tapped')));
check('the way back to the game and the simulated walk are at the top', /Back to the game[\s\S]*Play with a simulated location/.test(await words('.top')));
check('every storylet and arc is listed', (await count('#storylets details[data-state]')) >= 50 && (await count('section.arc')) >= 15);
check('no speaker marks show', !/\[[^\]\n]+\]\s*["\u201C]/.test(await admin.evaluate(() => document.querySelector('#storylets').textContent)));
check('every arc has its description before its storylets', await admin.evaluate(() => [...document.querySelectorAll('section.arc')].every((x) => { const d = x.querySelector('p'), first = x.querySelector('details[data-state]'); return d && first && !!(d.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING); })));
check('no game: no distance is shown that means nothing', (await words('#next')).trim() === '');
check('how it works has its table', (await count('#how table tr')) > 10);
check('8 to 12 things to read', (await count('#reading a')) >= 8 && (await count('#reading a')) <= 12);
await shoot('01-no-game');

const game = await newPage();
await game.goto(`${BASE}/?pretend=1`);
await game.click('[data-act=enter]'); await game.click('[data-act=runSetup]'); await game.click('[data-act=useLocation]');
await until(game, () => !!document.querySelector('.find'));
await game.click('[data-act=skipAddress]');
await game.evaluate(() => scrollTo(0, 1e4)); // clear of the strip
await game.click('[data-act=beginRun]');
await game.selectOption('[data-pretend=factor]', '10');
await game.selectOption('[data-pretend=speed]', '3.5');
await until(game, () => !!document.querySelector('.way'));
const found = () => until(game, () => window.__trip().screen === 'found', null, 600);

const see = async () => { await game.click('[data-pretend=away]'); await until(game, () => window.__trip().screen === 'sighting', null, 900); };
await game.click('[data-pretend=away]'); await until(game, () => window.__trip().walked > 20, null, 60);
await until(admin, () => document.querySelector('.next-bar'));
check('the distance to the next Sighting is shown', /Next Sighting\s*in \d+ m/.test(await words('#next')), await words('#next'));
await see();
await until(admin, () => /Simulated walk/i.test(document.querySelector('#now').textContent));
await until(admin, () => document.querySelector('#map [data-place]'));
check('places waiting: it follows the simulated walk without a reload', true);
check('what is seen is on the map', /glimpsed/.test(await admin.locator("#map").textContent()));
await until(admin, () => document.querySelector('.now-seen'));
check('the Sighting on the screen is shown', /On the screen/.test(await words('#next')), await words('#next'));
check('places waiting: their storylets are active', (await inState('active')) > 0);

await game.click('[data-pretend=there]');
await found();
await game.click('[data-pretend=stand]');
await until(admin, () => [...document.querySelectorAll('#map [data-place] text')].some((t) => t.textContent.endsWith(', played')) && document.querySelector('#map #path'));
check('after a scene: the map has the path and a played place', true);
check('after a scene: an arc is in progress', /in progress/i.test(await words('#now')));
await game.click('[data-act=moveOn]');
await until(game, () => window.__trip().screen === 'choose', null, 60);
await until(admin, () => document.querySelector('#storylets details[data-state=played]'));
const past = await inState('played');
check('after a scene: a storylet is played', past >= 1, `${past}`);

await admin.locator('#map [data-place]', { hasText: 'played' }).first().dispatchEvent('click');
check('a tapped place shows its storylet', /Conditions/.test(await words('#tapped')));
check('a trigger is marked, and that it was met when the scene played', /trigger, met when it played/.test(await words('#tapped')));
const streets = () => admin.evaluate(() => document.querySelector('#map .streets').getAttribute('d').slice(0, 60));
const changes = async (name, act) => { const was = await streets(); await act(); await admin.waitForTimeout(400); check(name, (await streets()) !== was); };
await admin.locator('#map').scrollIntoViewIfNeeded();
const m = await admin.locator('#map').boundingBox();
await changes('dragging moves the map', async () => { await admin.mouse.move(m.x + 60, m.y + 60); await admin.mouse.down(); await admin.mouse.move(m.x + 160, m.y + 120, { steps: 5 }); await admin.mouse.up(); });
await changes('the button further', () => admin.click('#further')); // a short walk is drawn as close as the map goes
await changes('the wheel zooms', () => admin.mouse.wheel(0, -200));
for (const id of ['closer', 'fit']) await changes(`the button ${id}`, () => admin.click(`#${id}`));
const linked = await admin.locator('#kinds a[data-open]').first().getAttribute('data-open');
await admin.locator('#kinds a[data-open]').first().evaluate((el) => { const d = el.closest('details'); if (d) d.open = true; });
await admin.locator('#kinds a[data-open]').first().click();
check('a link to a storylet opens it in the list', await admin.evaluate((k) => { const s = document.getElementById(`s-${k}`); const y = s.getBoundingClientRect().top; return !!s.closest('#storylets') && s.parentElement.open && y > -5 && y < innerHeight; }, linked));
await admin.locator(`#storylets details[data-key="${linked}"] summary`).click();
await admin.selectOption('#by-state', 'played');
check('the filter by state', (await count('#storylets details[data-state]')) === past);
await admin.locator('#storylets details[data-state] summary').first().click();
await see(); await game.click('[data-pretend=there]');
await found();
await game.click('[data-act=moveOn]'); // a scene stays until somebody goes on
await until(admin, (n) => document.querySelectorAll('#storylets details[data-state]').length > n, past);
check('states change while the page is open', (await count('#storylets details[data-state]')) > past);
check('an opened storylet stays open', (await count('#storylets details[data-state][open]')) === 1);
await admin.selectOption('#by-state', '');
await admin.selectOption('#by-kind', 'water');
check('the filter by kind of place', (await count('#storylets details[data-state]')) > 0 && (await count('#storylets details[data-state]')) < 50);
await admin.selectOption('#by-kind', '');
await shoot('02-simulated-walk');

check('the page writes nothing', (await admin.evaluate(() => window.__writes)) === 0);
check('nothing is asked of any other site', outside.length === 0, outside.slice(0, 3).join(' '));
check('no page errors', errors.length === 0, errors.join('; '));
await browser.close();
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
