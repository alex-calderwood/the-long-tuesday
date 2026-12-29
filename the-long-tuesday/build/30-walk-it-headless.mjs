// Plays the game in a headless browser at 390 px against a running copy of it: a walk of several scenes with nothing
// pressed after Begin, lifting, a phone outside New York whose map does not come and then does, or comes later because a lot has been asked for, a game saved in the old practice mode, and the test walk.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/30-walk-it-headless.mjs <base url> <screenshot dir>
// The pretend phone puts the player in Washington Square and gives the game the readings you choose; the clock is
// the browser's fake one, so waits take no time. The voice is stubbed: nothing is said aloud.
import { mkdirSync } from 'node:fs';
import { distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';
import { streetsAround, steps as stepsOf } from './25-keep-to-the-streets.mjs';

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
const sighting = (p) => p.evaluate(() => (window.__trip().screen === 'sighting' ? window.__trip().sighting : null));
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
  await p.waitForSelector('.find');
  await p.click('[data-act=skipAddress]'); // no destination: on to the pace
};
// Walk along a path (or straight to a place) in steps of 7 m every 5 seconds until the screen says so.
const town = streetsAround([START]);
const walk = async (p, from, to, done, most = 400) => {
  let pos = from;
  for (const next of stepsOf(from, Array.isArray(to) ? to : [to], 7).slice(0, most)) {
    if (await done()) return { pos, ok: true };
    pos = next;
    await fix(p, pos); await wait(p, 5);
  }
  return { pos, ok: await done() };
};
// A point `meters` further on than `b`, in line from `a`.
const beyond = (a, b, meters) => { const d = distanceMeters(a, b) || 1; const f = (d + meters) / d; return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }; };


// ---- a walk ----
const p = await newPage();
await p.goto(BASE + '/'); await p.waitForSelector('.landing');
check('nothing asks for location on the landing page', (await p.evaluate(() => window.__geo)) === 0);
await setUpWalk(p);
check('the run setup has no practice, stretch or speed source', !/practice|stretch|speed from/i.test(await text(p)));
await p.click('[data-act=beginRun]');
await p.evaluate(() => { window.__taps.length = 0; });
let pos = START;
await p.waitForSelector('.way');
check('the opening is told on the screen that says where to go, with no step taken', (await screenNow(p)) === 'choose' && /It is Tuesday/.test(await text(p)), await text(p));
const loose = () => p.evaluate(() => window.__trip().loose);
check('with no destination there is one loose direction, and nothing else to choose', (await p.locator('.way').count()) === 1 && !!(await loose()) && (await ways(p)).length === 0 && /Head (north|south|east|west)[\s\S]*Go ahead and begin your (walk|jog|run)\./.test(await text(p)) && !(await p.locator('.how-far').count()), await text(p));
check('only system controls', /^(compass )?menu settings$/.test(await acts(p)), await acts(p));
check('walking screen: two tones only', (await tones(p)).length <= 2, (await tones(p)).join(' | '));
await shot(p, '02-loose-direction');
const UP = bearingDegrees(START, await loose());
const next = async () => { const w = await walk(p, pos, town.onward(pos, UP, 2500), async () => !!(await sighting(p))); pos = w.pos; return sighting(p); };
let scenes = 0, passed = 0;
for (let i = 0; i < 8 && scenes < 4; i++) {
  const from = pos, target = await next();
  if (!target) break;
  if (i === 0) {
    check('after a short distance something is seen at a real place', distanceMeters(from, pos) >= 50 && !!target.name, `${Math.round(distanceMeters(from, pos))} m on: ${target.thing} at ${target.name}`);
    const page = await text(p), saidNow = (await p.evaluate(() => window.__said)).join(' ');
    check('it has the whole screen, with what the player can do', page.includes(target.text) && /or keep going\./.test(page) && (await p.locator('.way').count()) === 0, page);
    check('it is said', saidNow.includes(target.text.split('\n')[0].slice(0, 40)), saidNow.slice(-300));
    check('it fits the screen', await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth));
    check('a Sighting: two tones only, and only system controls', (await tones(p)).length <= 2 && (await acts(p)) === 'menu settings', await acts(p));
    await shot(p, '02-sighting');
    for (let k = 0; k < 40; k++) { await fix(p, { lat: pos.lat + (k % 2) * 0.00003, lon: pos.lon }, 0); await wait(p, 3); }
    check('standing still, it stays', !!(await sighting(p)));
  }
  if (i === 1) { // keep going past one
    const w = await walk(p, pos, town.past(pos, target), async () => (await screenNow(p)) === 'choose'); pos = w.pos; passed++;
    check('keeping going, the walk goes on without it', w.ok && !(await ways(p)).length);
    continue;
  }
  const there = await walk(p, pos, town.turnTo(target), async () => (await screenNow(p)) === 'found');
  pos = there.pos;
  if (!there.ok) break;
  scenes++;
  const scene = await text(p);
  if (LEVEL_WORDS.test(scene)) check(`scene ${scenes} prints no level word or list`, false, scene.slice(0, 200));
  if (!/^(menu moveOn|moveOn menu|menu) settings$|^menu settings moveOn$/.test(await acts(p))) check(`scene ${scenes} has only Continue`, false, await acts(p));
  if (scenes === 1) await shot(p, '03-scene');
  if (scenes % 2 === 1) {
    // walk on past the place
    const on = await walk(p, pos, beyond(pos, target, 80), async () => (await screenNow(p)) === 'choose', 30);
    // From where the scene came up: on the way to one place another can come first, and then the scene is that one's.
    const went = distanceMeters(there.pos, on.pos);
    check(`scene ${scenes}: the walk goes on when you walk on`, on.ok && went <= 75, `${Math.round(went)} m from where it began, ${on.ok ? 'the arrows are back' : 'no arrows'}, ${Math.round(distanceMeters(target, there.pos))} m from the place that was aimed for`);
    check(`scene ${scenes}: what was being read stays under the arrows`, (await p.locator('#still-reading').count()) === 1);
    pos = on.pos;
  } else {
    // stand there: the scene stays until Continue is tapped, however long that takes
    await wait(p, 180);
    check(`scene ${scenes}: standing there, it stays`, (await screenNow(p)) === 'found');
    await p.click('[data-act=moveOn]'); await p.evaluate(() => { window.__taps.pop(); });
    check(`scene ${scenes}: Continue goes on`, await until(p, async () => (await screenNow(p)) === 'choose', 10));
  }
  await fix(p, pos, 0);
}
check('at least four scenes played', scenes >= 4, `${scenes}`);
check('nothing was pressed after Begin but Continue, standing still', (await p.evaluate(() => window.__taps.filter((t) => t !== 'SUMMARY'))).length === 0, (await p.evaluate(() => window.__taps)).join(' '));

// turned toward, and then left far behind
// One far enough off that they are not there already when the turn is noticed. Nearer ones are kept going past.
let turned = await next();
for (let i = 0; i < 8 && turned && distanceMeters(pos, turned) < 85; i++) { pos = (await walk(p, pos, town.past(pos, turned), async () => (await screenNow(p)) !== 'sighting')).pos; turned = await next(); }
if (turned) {
  const w = await walk(p, pos, town.turnTo(turned), async () => (await screenNow(p)) !== 'sighting'); pos = w.pos;
  check('turning toward it adds it to the walking screen', (await screenNow(p)) === 'choose' && (await ways(p)).some((x) => x.thing === turned.thing), (await screenNow(p)));
  await shot(p, '03-turned-toward');
  const away = await walk(p, pos, beyond(turned, pos, 600), async () => (await screenNow(p)) === 'choose' && !(await ways(p)).some((x) => x.thing === turned.thing), 120);
  check('left far behind, it is let go', away.ok, `${Math.round(distanceMeters(turned, away.pos))} m from it`);
  pos = away.pos;
} else check('something more is seen', false);

await p.click('[data-act=menu]');
check('the menu holds the one End the walk', (await p.locator('[data-act=endWalk]').count()) === 1 && /End the walk/i.test(await text(p)));
const menuWords = (await text(p)).replace(await text(p, '#script'), ''); // the script is the story's own words, which may say "done"
check('the menu prints no level word or list', !LEVEL_WORDS.test(menuWords) && !/\bdone\b|\d of \d$/im.test(menuWords));
const parts = await p.locator('#app h2').allInnerTexts();
check('the menu says what has happened, where you are headed and the script', /happened/i.test(parts.join()) && /script/i.test(parts.join()) && parts.every((x) => /what you carry|what has happened|where you are headed|script/i.test(x)), parts.join(' | '));
check('the menu has only Back, End the walk and the settings', (await acts(p)) === 'backFromMenu endWalk settings', await acts(p));
await shot(p, '04-menu');
await p.click('[data-act=endWalk]');
check('End the walk ends it', (await screenNow(p)) === 'ended');
await shot(p, '05-ending');
check('walk: no page errors', p.errors.length === 0, p.errors.join('; '));

// ---- lifting ----
const l = await newPage();
await l.goto(BASE + '/'); await l.click('[data-act=enter]');
await l.click('[data-act=workoutSetup]');
await l.click('[data-act=addSetupPlayer]');
await l.click('[data-act=beginWorkout]');
check('lift: the opening is told over the first move', await until(l, async () => (await screenNow(l)) === 'effort') && /It is Tuesday/.test(await text(l)));
await l.click('[data-act=startEffort]'); await wait(l, 2);
const clock = () => text(l, '#clock');
await l.click('[data-act=menu]');
const parked = await l.evaluate(() => window.__trip().screen);
await wait(l, 20); await l.click('[data-act=backFromMenu]');
const left = await clock(); await wait(l, 3);
check('lift: a set waits while the menu is open, and goes on after it', parked === 'menu' && /:[345]\d$/.test(left) && (await clock()) !== left, `${left} then ${await clock()}`);
await l.click('[data-act=setDone]');
check('lift: the report offers its answers in plain words', /Did the whole set/i.test(await text(l)) && /Stopped early/i.test(await text(l)));
const goOn = l.locator('[data-act=doneReport]');
check('lift: no way on before anybody has answered', (await goOn.count()) === 0);
await shot(l, '06-lifting-report-before');
await l.locator('[data-act=report][data-level=fail]').nth(0).click();
check('lift: nor when one of two has', (await goOn.count()) === 0);
await l.locator('[data-act=report][data-level=slip]').nth(1).click();
check('lift: it comes when both have', (await goOn.count()) === 1);
await shot(l, '06-lifting-report-after');
await goOn.click();
check('lift: a set stopped early still gets its scene', (await screenNow(l)) === 'found' && !LEVEL_WORDS.test(await text(l)));
await l.click('[data-act=moveOn]');
check('lift: Continue brings the next move', await until(l, async () => (await screenNow(l)) === 'effort', 240));
check('lift: no page errors', l.errors.length === 0, l.errors.join('; '));

// ---- outside New York: first the live map does not come, then it does (answered here, so nothing leaves this computer) ----
const q = await newPage();
let mapUp = false, sorry = 502;
const g = (...pts) => pts.map(([lat, lon]) => ({ lat, lon }));
const answerTheMap = (r) => (mapUp ? r.fulfill({ json: { elements: [
  ...['Oak', 'Fell', 'Hayes'].map((n, i) => ({ type: 'way', tags: { highway: 'residential', name: `${n} Street` }, geometry: g([37.773 + i * 0.002, -122.424], [37.773 + i * 0.002, -122.4194], [37.773 + i * 0.002, -122.415]) })),
  { type: 'way', tags: { highway: 'residential', name: 'Gough Street' }, geometry: g([37.77, -122.4194], [37.773, -122.4194], [37.775, -122.4194], [37.777, -122.4194]) },
  { type: 'node', tags: { leisure: 'park', name: 'West Park' }, lat: 37.7749, lon: -122.4235 },
  { type: 'node', tags: { amenity: 'cafe', name: 'East Cafe' }, lat: 37.7749, lon: -122.4155 },
  { type: 'node', tags: { amenity: 'library', name: 'North Library' }, lat: 37.7785, lon: -122.4194 },
] } }) : r.fulfill({ status: sorry, body: '{}' }));
await q.route('**/api/area?*', answerTheMap);
const SF = { lat: 37.7749, lon: -122.4194 };
await q.goto(BASE + '/'); await q.click('[data-act=enter]'); await q.click('[data-act=runSetup]');
await q.click('[data-act=useLocation]'); await fix(q, SF, 0);
await q.waitForSelector('.find'); await q.click('[data-act=skipAddress]');
await q.click('[data-act=beginRun]');
await until(q, async () => (await screenNow(q)) === 'choose');
await fix(q, SF, 0);
await q.waitForSelector('text=No map yet');
check('no map: it says so, with Try again and Back', (await acts(q)) === 'home menu settings tryAgain', await acts(q));
await shot(q, '07-no-map');
await q.click('[data-act=home]');
check('Back goes home, with the walk there to continue', /Continue your walk/i.test(await text(q)));
await q.click('[data-act=resume]'); await fix(q, SF, 0);
await q.waitForSelector('text=No map yet');
mapUp = true;
await q.click('[data-act=tryAgain]'); await fix(q, SF, 0);
check('Try again, once the map comes, gives a direction in San Francisco', await until(q, async () => !!(await q.evaluate(() => window.__trip().loose)), 20));
// the 502 is the map this walk held back on purpose, which the browser reports as an error
const outsideErrors = q.errors.filter((e) => !/status of 502/.test(e));
check('outside: no page errors', outsideErrors.length === 0, outsideErrors.join('; '));

// ---- a lot of map has been asked for already (429): the walk goes on without it, and the map comes by itself later ----
{
  mapUp = false; sorry = 429;
  const b = await newPage();
  await b.addInitScript(() => { window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 0); }; }); // each line ends, so the next is said
  await b.route('**/api/area?*', answerTheMap);
  await b.goto(BASE + '/'); await b.click('[data-act=enter]'); await b.click('[data-act=runSetup]');
  await b.click('[data-act=useLocation]'); await fix(b, SF, 0);
  await b.waitForSelector('.find'); await b.click('[data-act=skipAddress]');
  await b.click('[data-act=beginRun]'); await fix(b, SF, 0);
  check('busy: the note is there', await until(b, async () => (await b.locator('#map-busy').count()) === 1, 20));
  check('busy: the walk goes on, with no button that stops it', /Go in any direction/.test(await text(b)) && !/No map yet/.test(await text(b)) && (await acts(b)) === 'compass menu settings', await acts(b));
  await shot(b, '07-map-busy');
  const game = () => b.evaluate(() => { const { session: x } = JSON.parse(localStorage.getItem('running-story-game')); return [x.startedAt, x.opener, x.phase].join(); });
  const was = await game();
  await walk(b, SF, { lat: 37.7785, lon: -122.4194 }, async () => false, 20);
  check('busy: it is said once', (await b.evaluate(() => window.__said.filter((x) => /A lot of map/.test(x)).length)) === 1);
  await b.reload(); await b.click('[data-act=enter]'); await b.click('[data-act=resume]'); await fix(b, SF, 0);
  check('busy: the saved game is the same one', (await game()) === was, `${was} then ${await game()}`);
  await until(b, async () => (await b.locator('#map-busy').count()) === 1, 20);
  mapUp = true;
  for (let i = 0; i < 62; i++) { await wait(b, 5); await fix(b, SF, 0); }
  check('busy: some minutes later the map is there and the note is gone', await until(b, async () => !!(await b.evaluate(() => window.__trip().loose)) && !(await b.locator('#map-busy').count()), 20));
  const others = b.errors.filter((e) => !/status of 429/.test(e));
  check('busy: no page errors', others.length === 0, others.join('; '));
}

// ---- a game saved in the old practice mode ----
const first = 'papers/1';
const old = { settings: { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] }, muted: false, mode: 'run', session: { mode: 'run', phase: 'effort', round: 1, players: [], nextPlayer: 1, done: [], offer: [first], current: first, last: null, ending: null, flags: [], log: [], arcs: [], startedAt: Date.now() } };
const o = await newPage({ save: old });
await o.goto(BASE + '/'); await o.click('[data-act=enter]');
await o.click('[data-act=resume]'); await fix(o, START, 0);
check('an old practice save carries on as a walk', await until(o, async () => (await o.locator('.way').count()) > 0, 20));
check('old save: no page errors', o.errors.length === 0, o.errors.join('; '));

// ---- the simulated location, switched on and off in the middle of a walk ----
{
  const m = await newPage();
  await m.goto(BASE + '/'); await m.waitForSelector('.landing');
  await setUpWalk(m); await m.click('[data-act=beginRun]'); await m.waitForSelector('.way');
  await fix(m, START, 0);
  await m.evaluate(() => { window.__same = true; });
  const now = () => m.evaluate(() => { const g = JSON.parse(localStorage.getItem('running-story-game')); return { same: window.__same === true, strip: document.querySelectorAll('#pretend').length, began: g.session.startedAt, opener: g.session.opener, at: g.session.walk.path.at(-1), clock: Date.now(), on: g.simulated }; });
  const flip = async () => { await m.click('[data-act=settings]'); await m.click('[data-act=pretend]'); await until(m, async () => /Simulated walk(On|Off)/.test((await text(m)).replace(/\s*\n\s*/g, '')), 5); await m.click('[data-act=backFromSettings]'); await wait(m, 2); };
  const a0 = await now(); await flip();
  await until(m, async () => (await now()).strip === 1, 10); const a1 = await now();
  check('switching the simulated location on goes on with the same walk', a1.same && a1.on && a1.began === a0.began && a1.opener === a0.opener && (await screenNow(m)) === 'choose', JSON.stringify([a0, a1]));
  check('and starts where the player is', distanceMeters(a0.at || START, a1.at) < 5);
  await m.selectOption('[data-pretend=factor]', '15'); await m.click('[data-pretend=away]'); await wait(m, 6);
  const a2 = await now(); check('it walks', distanceMeters(a1.at, a2.at) > 20 || (await wait(m, 6), distanceMeters(a1.at, (await now()).at) > 20));
  const before = (await now()).clock; await flip(); await fix(m, START, 0);
  const a3 = await now();
  check('switching it off goes on with the same walk too, and time never runs back', a3.same && !a3.strip && !a3.on && a3.began === a0.began && a3.clock >= before && ['choose', 'sighting'].includes(await screenNow(m)), JSON.stringify([a3, before]));
  await m.reload(); await m.waitForSelector('.landing'); check('and after loading the page again', !(await m.locator('#pretend').count()) && (await m.evaluate(() => Date.now())) >= before);
  check('switching: no page errors', m.errors.length === 0, m.errors.join('; '));
}

// ---- the simulated walk ----
const a = await newPage();
await a.goto(BASE + '/admin/');
check('/admin asks not to be indexed', (await a.locator('meta[name=robots][content=noindex]').count()) === 1);
await shot(a, '08-admin');
await a.evaluate(() => localStorage.setItem('running-story-game', '{"mine":true}'));
await a.click('text=Play with a simulated location');
await a.waitForSelector('#pretend');
await a.click('[data-act=enter]'); await a.click('[data-act=runSetup]'); await a.click('[data-act=useLocation]');
await until(a, async () => (await a.locator('.find').count()) === 1);
await a.click('[data-act=skipAddress]'); await a.click('[data-act=beginRun]');
await a.selectOption('[data-pretend=factor]', '10');
await a.selectOption('[data-pretend=speed]', '3.5');
await until(a, () => a.locator('.way').count(), 600);
await shot(a, '09-simulated-walk');
let played = 0;
for (let i = 0; i < 4; i++) {
  await a.click('[data-pretend=away]');
  if (!await until(a, async () => !!(await sighting(a)), 900)) break;
  if (i === 1) { await a.click('[data-pretend=on]'); check('the simulated walk can keep going', await until(a, async () => (await screenNow(a)) !== 'sighting', 200), await screenNow(a)); if (!await until(a, async () => !!(await sighting(a)), 900)) break; }
  if (i === 0) await shot(a, '10-simulated-sighting');
  await a.click('[data-pretend=there]');
  if (!await until(a, async () => (await screenNow(a)) === 'found', 600)) break;
  played++;
  if (i % 2) await a.click('[data-pretend=stand]');
  await a.click('[data-act=moveOn]'); // a scene stays until somebody goes on
  if (!await until(a, async () => (await screenNow(a)) === 'choose', 20)) break;
}
check('the simulated walk plays scenes from the strip', played === 4, `${played}`);
const stored = await a.evaluate(() => [localStorage.getItem('running-story-game'), !!localStorage.getItem('running-story-pretend')]);
check('the simulated walk never touches a real saved game', stored[0] === '{"mine":true}' && stored[1]);
check('simulated walk: no page errors', a.errors.length === 0, a.errors.join('; '));

await browser.close();
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
