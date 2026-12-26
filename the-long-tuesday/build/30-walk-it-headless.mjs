// Plays the game in a headless browser at 390 px against a running copy of it: a walk of several scenes with nothing
// pressed after Begin, lifting, a phone outside New York whose map does not come and then does, a game saved in the old practice mode, and the test walk.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/30-walk-it-headless.mjs <base url> <screenshot dir>
// The pretend phone puts the player in Washington Square and gives the game the readings you choose; the clock is
// the browser's fake one, so waits take no time. The voice is stubbed: nothing is said aloud.
import { mkdirSync } from 'node:fs';
import { iconTrouble } from './25-check-the-icon.mjs';
import { stepToward, distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));
const START = { lat: 40.7308, lon: -73.9973 };

const pretendPhone = `(() => {
  window.__geo = 0; window.__w = null; window.__said = []; window.__taps = [];
  const g = navigator.geolocation;
  g.watchPosition = (ok) => { window.__geo++; window.__w = ok; return 1; };
  g.clearWatch = () => {};
  if (window.speechSynthesis) { window.speechSynthesis.speak = (u) => window.__said.push(u.text); window.speechSynthesis.cancel = () => {}; }
  window.__fix = (lat, lon, speed) => window.__w && window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed, heading: null }, timestamp: Date.now() });
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('button, select, input, summary'); if (el) window.__taps.push(el.dataset.act || el.tagName); }, true);
})();`;

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const newPage = async ({ save = null } = {}) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await c.addInitScript(pretendPhone);
  if (save) await c.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('running-story-game', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(save));
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && p.errors.push(m.text()));
  await p.clock.install();
  return p;
};
const text = (p, sel = '#app') => p.locator(sel).innerText();
const screenNow = (p) => p.evaluate(() => window.__trip().screen);
const ways = (p) => p.evaluate(() => window.__trip().ways);
const fix = (p, pos, speed = 1.4) => p.evaluate(([a, s]) => window.__fix(a.lat, a.lon, s), [pos, speed]);
const wait = (p, seconds) => p.clock.runFor(seconds * 1000);
const acts = (p) => p.locator('#app button[data-act]').evaluateAll((els) => [...new Set(els.map((e) => e.dataset.act))].sort().join(' '));
const shot = (p, name) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const tones = (p) => p.evaluate(() => { const set = new Set(); for (const el of document.querySelectorAll('body, body *')) { const s = getComputedStyle(el); for (const v of [s.color, s.backgroundColor]) if (v && !/rgba\(0, 0, 0, 0\)|transparent/.test(v)) set.add(v); } return [...set]; });
const LEVEL_WORDS = /(^|\n)\s*(success|slip|fail)\b|\b(met|dropped):|Goals: \d/i;
const until = async (p, fn, seconds = 120) => { for (let i = 0; i < seconds; i++) { if (await fn()) return true; await wait(p, 1); } return fn(); };
const setUpWalk = async (p) => {
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
  await p.click('[data-act=useLocation]');
  await fix(p, START, 0);
  await p.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
};
// Walk in steps of 7 m every 5 seconds until the screen says so.
const walk = async (p, from, to, done, steps = 250) => {
  let pos = from;
  for (let i = 0; i < steps; i++) {
    if (await done()) return { pos, ok: true };
    pos = stepToward(pos, to, 7);
    await fix(p, pos); await wait(p, 5);
  }
  return { pos, ok: await done() };
};
// A point `meters` further on than `b`, in line from `a`.
const beyond = (a, b, meters) => { const d = distanceMeters(a, b) || 1; const f = (d + meters) / d; return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }; };

const iconOn = async (page, name) => { const wrong = await iconTrouble(page); check(`the icon covers nothing: ${name}`, !wrong.length, wrong.slice(0, 3).join('; ')); };

// ---- a walk ----
const p = await newPage();
await p.goto(BASE + '/'); await p.waitForSelector('.landing');
check('nothing asks for location on the landing page', (await p.evaluate(() => window.__geo)) === 0);
await iconOn(p, 'landing');
await setUpWalk(p);
await iconOn(p, 'run setup');
check('the run setup has no practice, stretch or speed source', !/practice|stretch|speed from/i.test(await text(p)));
await p.click('[data-act=beginRun]');
await p.evaluate(() => { window.__taps.length = 0; });
check('the opening is told with no play button', (await screenNow(p)) === 'opening' && (await acts(p)) === 'menu mute', await acts(p));
await iconOn(p, 'opening');
await shot(p, '01-opening');
await p.click('.about summary');
await until(p, async () => /Build [0-9a-f]{7}/.test(await text(p, '#about-body')), 5);
check('the i names the commit', /Build [0-9a-f]{7}\./.test(await text(p, '#about-body')), await text(p, '#about-body'));
await p.click('.about summary');
await p.evaluate(() => { window.__taps.length = 0; });

// about 15 m, and the ways come up
let pos = START;
pos = (await walk(p, START, { lat: START.lat + 0.001, lon: START.lon }, async () => (await screenNow(p)) === 'choose', 6)).pos;
check('walking about 15 m brings up the ways', (await screenNow(p)) === 'choose' && distanceMeters(START, pos) <= 30, `${Math.round(distanceMeters(START, pos))} m`);
await p.waitForSelector('.way');
check('three ways, with only system controls', (await p.locator('.way').count()) === 3 && /^(compass )?menu mute places$/.test(await acts(p)), await acts(p));
check('walking screen: two tones only', (await tones(p)).length <= 2, (await tones(p)).join(' | '));
await iconOn(p, 'ways');
await shot(p, '02-ways');

let scenes = 0;
for (let i = 0; i < 5; i++) {
  await p.waitForSelector('.way');
  const target = (await ways(p))[0];
  const there = await walk(p, pos, target, async () => (await screenNow(p)) === 'found');
  pos = there.pos;
  if (!there.ok) break;
  scenes++;
  const scene = await text(p);
  if (LEVEL_WORDS.test(scene)) check(`scene ${scenes} prints no level word or list`, false, scene.slice(0, 200));
  if ((await acts(p)) !== 'menu mute') check(`scene ${scenes} has no play button`, false, await acts(p));
  if (scenes === 1) { await iconOn(p, 'scene'); await shot(p, '03-scene'); }
  if (scenes % 2 === 1) {
    // walk on past the place
    const on = await walk(p, pos, beyond(pos, target, 80), async () => (await screenNow(p)) === 'choose', 30);
    const went = distanceMeters(target, on.pos);
    check(`scene ${scenes}: walking on brings the next ways`, on.ok && went <= 75, `${Math.round(went)} m from the place`);
    pos = on.pos;
  } else {
    // stand there: the scene stays for the reading time and 20 s more
    await wait(p, 18);
    check(`scene ${scenes}: standing there, it stays`, (await screenNow(p)) === 'found');
    check(`scene ${scenes}: then the next ways come by themselves`, await until(p, async () => (await screenNow(p)) === 'choose', 240));
  }
  await fix(p, pos, 0);
}
check('at least four scenes played', scenes >= 4, `${scenes}`);
check('nothing was pressed after Begin', (await p.evaluate(() => window.__taps.filter((t) => t !== 'SUMMARY'))).length === 0, (await p.evaluate(() => window.__taps)).join(' '));

// standing still never changes the ways; walking away from all of them does
await p.waitForSelector('.way');
const names = async () => (await ways(p)).map((w) => w.name).join(' | ');
const before = await names();
for (let i = 0; i < 40; i++) { await fix(p, { lat: pos.lat + (i % 2) * 0.00012, lon: pos.lon }, 0); await wait(p, 3); }
check('standing still keeps the same ways', (await names()) === before);
const list = await ways(p);
const bearings = list.map((w) => bearingDegrees(pos, w));
let clear = 0, most = -1;
for (let b = 0; b < 360; b += 5) { const gap = Math.min(...bearings.map((t) => Math.abs(((b - t + 540) % 360) - 180))); if (gap > most) { most = gap; clear = b; } }
const far = { lat: pos.lat + 0.02 * Math.cos((clear * Math.PI) / 180), lon: pos.lon + 0.0264 * Math.sin((clear * Math.PI) / 180) };
const away = await walk(p, pos, far, async () => (await screenNow(p)) === 'choose' && !!(await names()) && (await names()) !== before, 200);
check('walking away from all three picks new ones', away.ok && (await screenNow(p)) === 'choose', `after ${Math.round(distanceMeters(pos, away.pos))} m, gap ${most} degrees`);
pos = away.pos;

await p.click('[data-act=menu]');
check('the menu holds the one End the walk', (await p.locator('[data-act=endWalk]').count()) === 1 && /End the walk/i.test(await text(p)));
check('the menu prints no level word or list', !LEVEL_WORDS.test(await text(p)) && !/\bdone\b|\d of \d$/im.test(await text(p)));
const parts = await p.locator('#app h2').allInnerTexts();
check('the menu says what has happened, where you are headed and the script', /happened/i.test(parts.join()) && /script/i.test(parts.join()) && parts.every((x) => /what you carry|what has happened|where you are headed|script/i.test(x)), parts.join(' | '));
check('the menu has only Back, End the walk and the voice', (await acts(p)) === 'backFromMenu endWalk mute', await acts(p));
await iconOn(p, 'menu');
await shot(p, '04-menu');
await p.click('[data-act=endWalk]');
check('End the walk ends it', (await screenNow(p)) === 'ended');
await iconOn(p, 'ending');
await shot(p, '05-ending');
check('walk: no page errors', p.errors.length === 0, p.errors.join('; '));

// ---- lifting ----
const l = await newPage();
await l.goto(BASE + '/'); await l.click('[data-act=enter]');
await iconOn(l, 'home');
await l.click('[data-act=workoutSetup]');
await iconOn(l, 'lifting setup');
await l.click('[data-act=addSetupPlayer]');
await l.click('[data-act=beginWorkout]');
check('lift: the opening is followed by the first move, with nothing pressed', await until(l, async () => (await screenNow(l)) === 'effort'));
await iconOn(l, 'lifting');
await l.click('[data-act=startEffort]'); await wait(l, 2);
const clock = () => text(l, '#clock');
await l.click('[data-act=menu]');
const parked = await l.evaluate(() => window.__trip().screen);
await wait(l, 20); await l.click('[data-act=backFromMenu]');
const left = await clock(); await wait(l, 3);
check('lift: a set waits while the menu is open, and goes on after it', parked === 'menu' && /:[345]\d$/.test(left) && (await clock()) !== left, `${left} then ${await clock()}`);
await l.click('[data-act=setDone]');
check('lift: the report says why it asks, in plain words', /can't see you lift/.test(await text(l)) && /Did the whole set/i.test(await text(l)) && /Stopped early/i.test(await text(l)));
const goOn = l.locator('[data-act=doneReport]');
await iconOn(l, 'lifting report');
check('lift: no way on before anybody has answered', (await goOn.count()) === 0);
await shot(l, '06-lifting-report-before');
await l.locator('[data-act=report][data-level=fail]').nth(0).click();
check('lift: nor when one of two has', (await goOn.count()) === 0);
await l.locator('[data-act=report][data-level=slip]').nth(1).click();
check('lift: it comes when both have', (await goOn.count()) === 1);
await shot(l, '06-lifting-report-after');
await goOn.click();
check('lift: a set stopped early still gets its scene', (await screenNow(l)) === 'found' && !LEVEL_WORDS.test(await text(l)));
check('lift: then the next move comes by itself', await until(l, async () => (await screenNow(l)) === 'effort', 240));
check('lift: no page errors', l.errors.length === 0, l.errors.join('; '));

// ---- outside New York: first the live map does not come, then it does (answered here, so nothing leaves this computer) ----
const q = await newPage();
let mapUp = false;
const g = (...pts) => pts.map(([lat, lon]) => ({ lat, lon }));
await q.route('**/api/area?*', (r) => (mapUp ? r.fulfill({ json: { elements: [
  ...['Oak', 'Fell', 'Hayes'].map((n, i) => ({ type: 'way', tags: { highway: 'residential', name: `${n} Street` }, geometry: g([37.773 + i * 0.002, -122.424], [37.773 + i * 0.002, -122.4194], [37.773 + i * 0.002, -122.415]) })),
  { type: 'way', tags: { highway: 'residential', name: 'Gough Street' }, geometry: g([37.77, -122.4194], [37.773, -122.4194], [37.775, -122.4194], [37.777, -122.4194]) },
  { type: 'node', tags: { leisure: 'park', name: 'West Park' }, lat: 37.7749, lon: -122.4235 },
  { type: 'node', tags: { amenity: 'cafe', name: 'East Cafe' }, lat: 37.7749, lon: -122.4155 },
  { type: 'node', tags: { amenity: 'library', name: 'North Library' }, lat: 37.7785, lon: -122.4194 },
] } }) : r.fulfill({ status: 502, body: '{}' })));
const SF = { lat: 37.7749, lon: -122.4194 };
await q.goto(BASE + '/'); await q.click('[data-act=enter]'); await q.click('[data-act=runSetup]');
await q.click('[data-act=useLocation]'); await fix(q, SF, 0);
await q.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
await q.click('[data-act=beginRun]');
await until(q, async () => (await screenNow(q)) === 'choose');
await fix(q, SF, 0);
await q.waitForSelector('text=No map yet');
check('no map: it says so, with Try again and Back', (await acts(q)) === 'home menu mute tryAgain', await acts(q));
await iconOn(q, 'no map');
await shot(q, '07-no-map');
await q.click('[data-act=home]');
check('Back goes home, with the walk there to continue', /Continue your walk/i.test(await text(q)));
await q.click('[data-act=resume]'); await fix(q, SF, 0);
await q.waitForSelector('text=No map yet');
mapUp = true;
await q.click('[data-act=tryAgain]'); await fix(q, SF, 0);
check('Try again, once the map comes, finds the ways in San Francisco', await until(q, async () => (await ways(q)).length === 3, 20));
// the 502 is the map this walk held back on purpose, which the browser reports as an error
const outsideErrors = q.errors.filter((e) => !/status of 502/.test(e));
check('outside: no page errors', outsideErrors.length === 0, outsideErrors.join('; '));

// ---- a game saved in the old practice mode ----
const first = 'papers/1';
const old = { settings: { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] }, muted: false, mode: 'run', session: { mode: 'run', phase: 'effort', round: 1, players: [], nextPlayer: 1, done: [], offer: [first], current: first, last: null, ending: null, flags: [], log: [], arcs: [], startedAt: Date.now() } };
const o = await newPage({ save: old });
await o.goto(BASE + '/'); await o.click('[data-act=enter]');
await o.click('[data-act=resume]'); await fix(o, START, 0);
check('an old practice save carries on as a walk', await until(o, async () => (await ways(o)).length === 3, 20));
check('old save: no page errors', o.errors.length === 0, o.errors.join('; '));

// ---- the test walk ----
const a = await newPage();
await a.goto(BASE + '/admin/');
check('/admin asks not to be indexed', (await a.locator('meta[name=robots][content=noindex]').count()) === 1);
await shot(a, '08-admin');
await a.evaluate(() => localStorage.setItem('running-story-game', '{"mine":true}'));
await a.click('text=Play with a simulated location');
await a.waitForSelector('#pretend');
await a.click('[data-act=enter]'); await a.click('[data-act=runSetup]'); await a.click('[data-act=useLocation]');
await until(a, () => a.evaluate(() => !document.querySelector('[data-act=beginRun]').disabled));
await a.click('[data-act=beginRun]');
await a.selectOption('[data-pretend=factor]', '10');
await a.selectOption('[data-pretend=speed]', '3.5');
await until(a, () => a.locator('.way').count(), 600);
await shot(a, '09-test-walk-ways');
let played = 0;
for (let i = 0; i < 4; i++) {
  await until(a, () => a.locator('.way').count(), 600);
  await a.click(`[data-pretend="${i % 3}"]`);
  await until(a, async () => (await screenNow(a)) === 'found', 600);
  played++;
  if (i % 2) await a.click('[data-pretend=stand]');
  await until(a, async () => (await screenNow(a)) === 'choose', 600);
}
check('the test walk plays scenes from the strip', played === 4, `${played}`);
// the full list: any place in reach, not only the three
await a.click('[data-pretend=stand]');
await until(a, () => a.locator('.way').count(), 600);
await a.click('[data-act=places]');
await a.waitForSelector('.place-list li');
await until(a, async () => (await a.locator('.place-list li').count()) >= 200, 100);
check('places: a few hundred to go to', (await a.locator('.place-list li').count()) >= 200, `${await a.locator('.place-list li').count()}`);
await shot(a, '10-places');
await a.fill('#places-q', 'park');
const some = await a.locator('.place-list li:not([hidden])').count();
check('places: the list narrows by name', some > 0 && some < 200, `${some}`);
const wanted = a.locator('.place-list li:not([hidden]) button').nth(1);
const wantedName = await wanted.locator('.place-name').evaluate((el) => el.firstChild.textContent);
await wanted.click();
await until(a, async () => (await screenNow(a)) === 'choose');
const chosen = await a.evaluate(() => window.__trip().ways.map((w) => w.name));
check('places: the one tapped is now a way to go', chosen.includes(wantedName), `${wantedName} in ${chosen.join(', ')}`);
check('the simulated walk names its buttons for the places', await until(a, async () => (await a.locator('#pretend').innerText()).includes(wantedName)));
await a.click(`[data-pretend="${chosen.indexOf(wantedName)}"]`);
check('places: walking there tells a scene', await until(a, async () => (await screenNow(a)) === 'found', 900));
const stored = await a.evaluate(() => [localStorage.getItem('running-story-game'), !!localStorage.getItem('running-story-pretend')]);
check('the test walk never touches a real saved game', stored[0] === '{"mine":true}' && stored[1]);
check('test walk: no page errors', a.errors.length === 0, a.errors.join('; '));

await browser.close();
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
