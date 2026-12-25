// Plays the test walk in one tab and reads /admin in another, against a running copy of the game. The clock of both is a stand-in.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/45-walk-the-admin.mjs <base url> <screenshot dir>
import { mkdirSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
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
await admin.waitForSelector('#storylets details');
await admin.waitForSelector('#map .streets');
const count = (sel) => admin.locator(sel).count();
const words = (sel) => admin.locator(sel).innerText();
const summaries = () => admin.locator('#storylets summary').allInnerTexts();
const inState = async (state) => (await summaries()).filter((s) => s.includes(`: ${state}.`)).length;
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
check('no game: nothing is active or past', (await inState('active')) + (await inState('past')) === 0);
check('no game: some storylets could match now', (await inState('could match now')) > 0);
check('no game: the neighborhood has places', (await count('#map [data-around]')) > 0, `${await count('#map [data-around]')}`);
check('no game: no path', (await count('#map #path')) === 0);
await admin.locator('#map [data-around]').first().dispatchEvent('click');
check('no game: a tapped place says what it could hold', /It could hold/.test(await words('#tapped')));
check('the link to the test walk is at the top', (await admin.locator('main > p a').first().innerText()) === 'Walk it from your chair');
check('every storylet and arc is listed', (await count('#storylets details')) >= 50 && (await count('#arcs details')) >= 15);
check('no speaker marks show', !/\[[^\]\n]+\]\s*["\u201C]/.test(await admin.evaluate(() => document.querySelector('#storylets').textContent)));
check('how it works has its table', (await count('#how table tr')) > 10);
check('8 to 12 things to read', (await count('#reading a')) >= 8 && (await count('#reading a')) <= 12);
await shoot('01-no-game');

const game = await newPage();
await game.goto(`${BASE}/?pretend=1`);
await game.click('[data-act=enter]'); await game.click('[data-act=runSetup]'); await game.click('[data-act=useLocation]');
await until(game, () => !document.querySelector('[data-act=beginRun]').disabled);
await game.click('[data-act=beginRun]');
await game.selectOption('[data-pretend=factor]', '10');
await game.selectOption('[data-pretend=speed]', '3.5');
await until(game, () => !!document.querySelector('.way'));
const found = () => until(game, () => window.__trip().screen === 'found', null, 600);
const choosing = () => until(game, () => window.__trip().screen === 'choose' && window.__trip().ways.length, null, 600);

await until(admin, () => /test walk/.test(document.querySelector('#now').textContent));
await until(admin, () => document.querySelector('#map [data-place]'));
check('ways on offer: it follows the test walk without a reload', true);
check('ways on offer: they are on the map as waiting', /waiting/.test(await admin.locator("#map").textContent()));
check('ways on offer: their storylets are active', (await inState('active')) > 0);

await game.click('[data-pretend="0"]');
await found();
await game.click('[data-pretend=stand]');
await until(admin, () => [...document.querySelectorAll('#map [data-place] text')].some((t) => t.textContent.endsWith(', told')) && document.querySelector('#map #path'));
check('after a scene: the map has the path and a told place', true);
check('after a scene: an arc is in progress', /In progress/.test(await words('#now')));
await choosing();
await until(admin, () => [...document.querySelectorAll('#storylets summary')].some((s) => s.textContent.includes(': past.')));
const past = await inState('past');
check('after a scene: a storylet is past', past >= 1, `${past}`);

await admin.locator('#map [data-place]', { hasText: 'told' }).first().dispatchEvent('click');
check('a tapped place shows its storylet', /What it waits on/i.test(await words('#tapped')));
check('a trigger is marked, and that it held when the scene was told', /trigger, held when it was told/.test(await words('#tapped')));
const streets = () => admin.evaluate(() => document.querySelector('#map .streets').getAttribute('d').slice(0, 60));
const changes = async (name, act) => { const was = await streets(); await act(); await admin.waitForTimeout(400); check(name, (await streets()) !== was); };
await admin.locator('#map').scrollIntoViewIfNeeded();
const m = await admin.locator('#map').boundingBox();
await changes('dragging moves the map', async () => { await admin.mouse.move(m.x + 60, m.y + 60); await admin.mouse.down(); await admin.mouse.move(m.x + 160, m.y + 120, { steps: 5 }); await admin.mouse.up(); });
await changes('the wheel zooms', () => admin.mouse.wheel(0, -200));
for (const id of ['closer', 'further', 'fit']) await changes(`the button ${id}`, () => admin.click(`#${id}`));
const linked = await admin.locator('#arcs a[data-open]').first().getAttribute('data-open');
await admin.locator('#arcs summary').first().click();
await admin.locator('#arcs a[data-open]').first().click();
check('a link to a storylet opens it in the list', await admin.evaluate((k) => { const s = document.getElementById(`s-${k}`); const y = s.getBoundingClientRect().top; return !!s.closest('#storylets') && s.parentElement.open && y > -5 && y < innerHeight; }, linked));
await admin.locator(`#storylets details[data-key="${linked}"] summary`).click();
await admin.locator('#arcs summary').first().click();
await admin.selectOption('#by-state', 'past');
check('the filter by state', (await count('#storylets details')) === past);
await admin.locator('#storylets summary').first().click();
await game.click('[data-pretend="1"]');
await found();
await until(admin, (n) => document.querySelectorAll('#storylets details').length > n, past);
check('states change while the page is open', (await count('#storylets details')) > past);
check('an opened storylet stays open', (await count('#storylets details[open]')) === 1);
await admin.selectOption('#by-state', '');
await admin.selectOption('#by-kind', 'water');
check('the filter by kind of place', (await count('#storylets details')) > 0 && (await count('#storylets details')) < 50);
await admin.selectOption('#by-kind', '');
await admin.locator('#arcs summary').first().click();
await shoot('02-test-walk');

check('the page writes nothing', (await admin.evaluate(() => window.__writes)) === 0);
check('nothing is asked of any other site', outside.length === 0, outside.slice(0, 3).join(' '));
check('no page errors', errors.length === 0, errors.join('; '));
await browser.close();
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
