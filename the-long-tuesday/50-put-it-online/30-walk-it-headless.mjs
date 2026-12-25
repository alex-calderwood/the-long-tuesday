// Plays the game in a headless browser at 390 px with a pretend phone, against a running copy of it:
// a walk to a real place, then a whole practice session (people coming back, the cat, a story finished,
// What I have, an ending), then one lifting round, then a phone outside New York.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/30-walk-it-headless.mjs <base url> <screenshot dir> [prefix]
// The pretend phone puts the player in Washington Square, gives the game readings you control, and turns on command.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { makeMap } from '../40-show-the-game/70-load-the-map.js';
import { pickTargets } from '../35-find-your-way/30-pick-the-targets.js';
import { stepToward, distanceMeters, bearingDegrees, turnNeeded } from '../35-find-your-way/10-measure-the-ground.js';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS, prefix = 'v4-'] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

// The same picking the page does, from the same tiles, so the test knows where the three places are.
const story = JSON.parse(readFileSync(join(root, 'dist/story.json'), 'utf8'));
const tiles = makeMap(async (url) => { const f = join(root, 'dist', url.replace(/^\.\//, '')); try { const t = readFileSync(f, 'utf8'); return { ok: true, json: async () => JSON.parse(t) }; } catch { return { ok: false }; } });
const start = { lat: 40.7308, lon: -73.9973 };
const { data } = await tiles.around(start.lat, start.lon);
// Round 1 offers the first beats of the first three stories (none started yet; new ones rotate from the first).
const firstBeats = story.stories.filter((s) => !s.loose).slice(0, 3).map((s) => ({ id: s.beats[0].key, livesAt: s.beats[0].livesAt }));
const expected = pickTargets(start, data, firstBeats, { round: 1 });
const beatOf = (key) => story.stories.flatMap((s) => s.beats.map((b) => ({ ...b, storyName: s.name }))).find((b) => b.key === key);
// Copy that tells the player what the game is or what is about to happen. None of it should be on any screen.
const EXPLAINING = /surreal|written in advance|made up while you play|you earn|find out what|each way leads|each move leads|every pair|combine|what you know so far|the result depends|each round you|hold it well|ease off and|leads to:|is about to/i;
const explains = async (pg) => EXPLAINING.test(await text(pg));
check('the test can compute three places from the real tiles', expected.length === 3);

const pretendPhone = `(() => {
  window.__geo = 0; window.__w = null;
  const g = navigator.geolocation;
  g.watchPosition = (ok) => { window.__geo++; window.__w = ok; return 1; };
  g.clearWatch = () => {};
  window.__fix = (lat, lon, speed, accuracy = 8, heading = null) => window.__w({ coords: { latitude: lat, longitude: lon, accuracy, speed, heading }, timestamp: Date.now() });
  window.__heading = (h) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: (360 - h) % 360, absolute: true }));
})();`;

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const newPage = async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['accelerometer', 'gyroscope', 'magnetometer'] });
  await c.addInitScript(pretendPhone);
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  return p;
};
const text = (p, sel = '#app') => p.locator(sel).innerText();
const feet = (t) => { const m = t.match(/([\d.]+)\s*(ft|mi)/); return m ? Number(m[1]) * (m[2] === 'mi' ? 5280 : 1) : NaN; };
const turnOf = (p, i) => p.evaluate((n) => parseFloat(document.querySelector(`[data-way="${n}"] .arrow`).style.getPropertyValue('--turn')), i);
const tones = (p) => p.evaluate(() => {
  const set = new Set();
  for (const el of document.querySelectorAll('body, body *')) {
    const s = getComputedStyle(el);
    for (const v of [s.color, s.backgroundColor, s.borderTopColor, s.borderTopWidth !== '0px' ? s.borderTopColor : null, el instanceof SVGElement && s.fill !== 'none' ? s.fill : null, el instanceof SVGElement && s.stroke !== 'none' ? s.stroke : null]) if (v && !/rgba\(0, 0, 0, 0\)|transparent/.test(v)) set.add(v);
  }
  return [...set];
});

const p = await newPage();
await p.goto(BASE + '/'); await p.waitForSelector('.landing');
check('nothing asks for location on the landing page', (await p.evaluate(() => window.__geo)) === 0);
check('landing: two tones only', (await tones(p)).length <= 2, (await tones(p)).join(' | '));
await p.screenshot({ path: `${SHOTS}/${prefix}01-landing.png` });
await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
await p.check('input[name=source][value=gps]');
check('nothing asks for location until the tap', (await p.evaluate(() => window.__geo)) === 0);
await p.click('[data-act=useLocation]');
await p.evaluate((s) => window.__fix(s.lat, s.lon, 0), start);
await p.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
await p.click('[data-act=beginRun]'); await p.click('[data-act=begin]');
await p.waitForSelector('text=Finding you');
await p.screenshot({ path: `${SHOTS}/${prefix}02-finding-you.png` });
await p.evaluate((s) => window.__fix(s.lat, s.lon, 0), start);
await p.waitForSelector('.way');

// N2: where you are, the ways, the distances
const where = (await text(p, '#where')).trim();
check('it says where you are, in street or place words', where.length > 3 && where !== 'Off the named streets', where);
check('three ways', (await p.locator('.way').count()) === 3);
const shown = await p.locator('.way .what').allInnerTexts();
check('the three places are the ones the pretend-picker expects', expected.every((o, i) => shown[i].toUpperCase().includes(o.name.toUpperCase())), shown.join(' | '));
const dists0 = await p.locator('.way .num').allInnerTexts();
check('each way shows a distance', dists0.every((d) => /\d+(\.\d)? (ft|mi)/.test(d)), dists0.join(' | '));
check('no story choice buttons on the screen', (await p.locator('[data-act=pick]').count()) === 0 && !/Each way leads to something different/.test(await text(p)));
check('map credit is shown', /OpenStreetMap contributors/.test(await text(p)));
check('walking screen: two tones only', (await tones(p)).length <= 2, (await tones(p)).join(' | '));
check('S1: the walk opens with a goal', (await p.locator('#goal').count()) === 1, (await text(p, '#goal').catch(() => '')).trim());
check('S2: every way states its promise', (await p.locator('.way .promise').count()) === 3, (await p.locator('.way .promise').allInnerTexts()).join(' | '));
check('S2: every way shows the icon of what waits there', (await p.locator('.way .what svg').count()) === 3);
await p.screenshot({ path: `${SHOTS}/${prefix}03-walk-start.png`, fullPage: true });

// the arrow turns as the phone turns
await p.evaluate(() => window.__heading(0)); await p.waitForTimeout(150);
const t0 = await turnOf(p, 0);
await p.evaluate(() => window.__heading(90)); await p.waitForTimeout(150);
const t90 = await turnOf(p, 0);
const b0 = bearingDegrees(start, expected[0]);
check('facing north, the arrow is the bearing', Math.abs(t0 - turnNeeded(b0, 0)) <= 1, `${t0} vs ${turnNeeded(b0, 0).toFixed(0)}`);
check('turn the phone 90 degrees right and the arrow turns 90 degrees left', Math.abs(t90 - turnNeeded(b0, 90)) <= 1, `${t90} vs ${turnNeeded(b0, 90).toFixed(0)}`);
await p.screenshot({ path: `${SHOTS}/${prefix}04-arrow-turned.png` });

// N1: the walk is the choice. Walk to the first place; the distance falls the whole way.
const target = expected[0];
let pos = start, last = feet(dists0[0]), monotone = true, steps = 0, found = false;
for (; steps < 120; steps++) {
  pos = stepToward(pos, target, 12);
  await p.evaluate((a) => window.__fix(a.lat, a.lon, 3.2), pos);
  await p.waitForTimeout(60);
  if ((await p.locator('[data-act=next]').count()) > 0) { found = true; break; }
  const now = feet(await text(p, '[data-way="0"] .num'));
  if (now > last + 25) monotone = false;
  last = now;
  if (steps === 8) await p.screenshot({ path: `${SHOTS}/${prefix}05-walking.png`, fullPage: true });
}
check('the distance to the place fell all the way there', monotone);
check('arriving finds the thing, with no tap', found, `steps ${steps}`);
const foundText = await text(p);
check('the beat screen names where you got to and the story', foundText.includes(target.name) && foundText.toUpperCase().includes(beatOf(target.thing).storyName.toUpperCase()), foundText.slice(0, 120).replace(/\n/g, ' | '));
check('the beat screen does not explain', !(await explains(p)));
await p.screenshot({ path: `${SHOTS}/${prefix}06-found.png`, fullPage: true });
await p.click('[data-act=have]');
check('What I have: one story started, and whoever was in it', (await p.locator('[data-story]').count()) === 1 && (await p.locator('[data-person]').count()) === (beatOf(target.thing).with || []).length);
await p.screenshot({ path: `${SHOTS}/${prefix}07-what-i-have.png`, fullPage: true });
await p.click('[data-act=backFromHave]'); await p.click('[data-act=next]');
await p.evaluate((a) => window.__fix(a.lat, a.lon, 0), pos); await p.waitForSelector('.way');
check('next round: three new ways', (await p.locator('.way').count()) === 3);
await p.screenshot({ path: `${SHOTS}/${prefix}08-next-round.png`, fullPage: true });
check('no page errors in the walk', p.errors.length === 0, p.errors.join('; '));


// A whole practice session: always take the first way on offer, which is the story furthest along.
const s = await newPage();
await s.goto(BASE + '/?stretch=2'); await s.click('[data-act=enter]');
check('home does not explain', !(await explains(s)));
await s.screenshot({ path: `${SHOTS}/${prefix}10-home.png`, fullPage: true });
await s.click('[data-act=runSetup]');
await s.check('input[name=source][value=practice]');
await s.selectOption('select[data-set=stretch]', '2');
check('run setup does not explain', !(await explains(s)));
await s.click('[data-act=beginRun]');
check('the opening does not explain', !(await explains(s)), (await text(s)).slice(0, 200).replace(/\n/g, ' | '));
await s.screenshot({ path: `${SHOTS}/${prefix}11-opening.png`, fullPage: true });
await s.click('[data-act=begin]');
await s.screenshot({ path: `${SHOTS}/${prefix}12-first-choice.png`, fullPage: true });
const seen = {};
let looseAt = null, reloadKept = null; const looseFired = [];
let closedAt = null, returnAt = null, catAt = null, rounds = 0, explaining = [];
for (; rounds < 20; rounds++) {
  await s.waitForSelector('[data-act=pick]');
  if (await explains(s)) explaining.push(`choose ${rounds + 1}`);
  // S2: once a loose storylet is on offer, take it, to see one fire.
  const loose = s.locator('[data-act=pick][data-beat^="cat/"]');
  const pickIt = looseFired.length < 3 && (await loose.count()) ? loose.first() : s.locator('[data-act=pick]').first();
  const key = await pickIt.getAttribute('data-beat');
  if (key.startsWith('cat/')) { looseFired.push(key); looseAt = looseFired.join(', '); }
  await pickIt.click();
  await s.click('[data-act=startEffort]');
  await s.waitForSelector('[data-act=next], [data-act=finish].primary', { timeout: 15000 });
  if (await explains(s)) explaining.push(`beat ${key}`);
  const b = beatOf(key);
  const story0 = key.split('/')[0];
  const back = (b.with || []).find((w) => w !== 'cat' && seen[w] && !seen[w].has(story0));
  for (const w of b.with || []) (seen[w] = seen[w] || new Set()).add(story0);
  const n = String(rounds + 1).padStart(2, '0');
  if (rounds === 0) await s.screenshot({ path: `${SHOTS}/${prefix}13-first-beat-${key.replace('/', '-')}.png`, fullPage: true });
  if (!catAt && (b.with || []).includes('cat')) { catAt = key; await s.screenshot({ path: `${SHOTS}/${prefix}14-the-cat-${key.replace('/', '-')}.png`, fullPage: true }); }
  if (!returnAt && back) { returnAt = `${back} in ${key}`; await s.screenshot({ path: `${SHOTS}/${prefix}15-someone-returns-${back}-${key.replace('/', '-')}.png`, fullPage: true }); }
  if (!closedAt && (await s.locator('h1[data-closed=true]').count())) { closedAt = key; await s.screenshot({ path: `${SHOTS}/${prefix}16-a-story-closes-${key.replace('/', '-')}.png`, fullPage: true }); }
  if (key.startsWith('cat/')) await s.screenshot({ path: `${SHOTS}/${prefix}24-storylet-${key.replace('/', '-')}.png`, fullPage: true });
  if (rounds === 4) {
    // S2: a reload in the middle of a session keeps everything played so far.
    const before = await s.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
    const doneOf = (j) => { const g = Object.values(JSON.parse(j)).map((v) => { try { return JSON.parse(v); } catch { return null; } }).find((v) => v && v.session); return g ? g.session.done.length : -1; };
    await s.reload();
    await s.waitForSelector('[data-act=enter]'); await s.click('[data-act=enter]');
    await s.click('[data-act=resume]');
    await s.waitForSelector('[data-act=next]');
    const after = await s.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
    reloadKept = `${doneOf(before)} beats before, ${doneOf(after)} after`;
    check('S2: a reload mid-session keeps progress', doneOf(before) === 5 && doneOf(after) === 5, reloadKept);
    await s.screenshot({ path: `${SHOTS}/${prefix}25-after-reload.png`, fullPage: true });
  }
  if (closedAt && returnAt && catAt && looseFired.includes('cat/2') && rounds >= 9) break;
  await s.click('[data-act=next]');
}
check('a story closed in the session', !!closedAt, `${closedAt} after ${rounds + 1} rounds`);
check('someone came back in a later beat of another story', !!returnAt, returnAt || '');
check('the cat turned up', !!catAt, catAt || '');
check('S2: a loose storylet fired', !!looseAt, looseAt || '');
check('S2: a promise and its payoff: the cat goes in the red door, then the red door opens', looseFired.includes('cat/1') && looseFired.includes('cat/2'), looseFired.join(' '));
check('no explaining copy on any choice or beat', explaining.length === 0, explaining.join(', '));
await s.click('[data-act=have]');
check('What I have: people with icons and names, stories with icons and names', (await s.locator('[data-person] svg').count()) >= 3 && (await s.locator('[data-story] svg').count()) >= 2 && (await s.locator('[data-story][data-closed=true]').count()) >= 1);
check('What I have does not explain', !(await explains(s)));
await s.screenshot({ path: `${SHOTS}/${prefix}17-what-i-have.png`, fullPage: true });
await s.click('[data-act=backFromHave]');
await s.click('[data-act=recap]');
await s.screenshot({ path: `${SHOTS}/${prefix}18-so-far.png`, fullPage: true });
await s.click('[data-act=backFromRecap]');
await s.locator('[data-act=finish]').first().click();
check('the ending does not explain', !(await explains(s)), (await text(s)).slice(0, 160).replace(/\n/g, ' | '));
await s.screenshot({ path: `${SHOTS}/${prefix}19-ending.png`, fullPage: true });
check('session: no page errors', s.errors.length === 0, s.errors.join('; '));

// S2b: story sifting. Prefer storylets that happen by the water; the game should notice and pay it off.
const w = await newPage();
await w.goto(BASE + '/?stretch=2'); await w.click('[data-act=enter]');
if (process.env.EXPECT_BUILD) check(`home footer says Build ${process.env.EXPECT_BUILD}.`, (await text(w)).includes(`Build ${process.env.EXPECT_BUILD}.`));
await w.click('[data-act=runSetup]'); await w.check('input[name=source][value=practice]'); await w.click('[data-act=beginRun]'); await w.click('[data-act=begin]');
const sifted = []; const orders = [];
for (let r = 0; r < 18 && sifted.length < 2; r++) {
  await w.waitForSelector('[data-act=pick]');
  const keys = await w.locator('[data-act=pick]').evaluateAll((els) => els.map((e) => e.getAttribute('data-beat')));
  const key = keys.find((k) => k.startsWith('noticed/')) || keys.find((k) => (beatOf(k).livesAt || [])[0] === 'water') || keys.find((k) => k === 'cat/1' || k === 'lastcar/1') || keys[0];
  if (key.startsWith('noticed/')) { sifted.push(key); orders.push(keys.join(' ')); }
  await w.click(`[data-act=pick][data-beat="${key}"]`); await w.click('[data-act=startEffort]');
  await w.waitForSelector('[data-act=next]', { timeout: 15000 });
  if (key.startsWith('noticed/')) await w.screenshot({ path: `${SHOTS}/${prefix}26-sifted-${key.replace('/', '-')}.png`, fullPage: true });
  await w.click('[data-act=next]');
}
check('S2b: the walk noticed water twice, then always water, and paid each off', sifted.includes('noticed/1') && sifted.includes('noticed/2'), `${sifted.join(', ')}; offers when it fired: ${orders.join(' / ')}`);
check('S2b: a noticed storylet is offered right after the story under way', orders.every((o) => /^\S+ noticed\//.test(o) || /^noticed\//.test(o)), orders.join(' / '));
check('S2b: no page errors', w.errors.length === 0, w.errors.join('; '));

// One lifting round.
const l = await newPage();
await l.goto(BASE + '/'); await l.click('[data-act=enter]'); await l.click('[data-act=workoutSetup]');
check('lift setup does not explain', !(await explains(l)));
await l.click('[data-act=beginWorkout]'); await l.click('[data-act=begin]');
check('lift choice: three moves, each with a lead and a swap', (await l.locator('[data-act=pick]').count()) === 3 && /Swap:/.test(await text(l)));
check('lift choice does not explain', !(await explains(l)));
await l.screenshot({ path: `${SHOTS}/${prefix}20-lift-choice.png`, fullPage: true });
await l.locator('[data-act=pick]').first().click();
await l.screenshot({ path: `${SHOTS}/${prefix}21-lift-move.png`, fullPage: true });
await l.click('[data-act=startEffort]'); await l.waitForTimeout(1500); await l.click('[data-act=setDone]');
await l.click('[data-act=report][data-level=slip]'); await l.click('[data-act=doneReport]');
check('lift round finds a beat at the group level', /slip/i.test(await text(l, '.meta')) && (await l.locator('[data-act=next]').count()) === 1);
check('lift beat does not explain', !(await explains(l)));
await l.screenshot({ path: `${SHOTS}/${prefix}22-lift-beat.png`, fullPage: true });
check('lift: no page errors', l.errors.length === 0, l.errors.join('; '));

// outside the map
const q = await newPage();
await q.goto(BASE + '/'); await q.click('[data-act=enter]'); await q.click('[data-act=runSetup]');
await q.check('input[name=source][value=gps]'); await q.click('[data-act=useLocation]');
await q.evaluate(() => window.__fix(37.7749, -122.4194, 0));
await q.waitForFunction(() => !document.querySelector('[data-act=beginRun]').disabled);
await q.click('[data-act=beginRun]'); await q.click('[data-act=begin]');
await q.evaluate(() => window.__fix(37.7749, -122.4194, 0));
await q.waitForSelector('text=Only New York City');
check('outside New York: it says so, and offers practice mode', (await q.locator('[data-act=usePractice]').count()) === 1);
await q.screenshot({ path: `${SHOTS}/${prefix}23-outside-new-york.png`, fullPage: true });
await q.click('[data-act=usePractice]');
check('practice mode brings the old buttons back', (await q.locator('[data-act=pick]').count()) === 3);
check('outside run: no page errors', q.errors.length === 0, q.errors.join('; '));
await browser.close();
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
