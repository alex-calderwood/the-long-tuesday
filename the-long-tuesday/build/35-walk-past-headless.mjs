// Runs past a place and back in a headless browser at 390 px, with a small story of its own: a glimpse when running past, nothing more once
// the place is behind, the scene after turning back, a storylet that opens two arcs, and the name, the thing and the line of talk in the menu.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node build/35-walk-past-headless.mjs <screenshot dir> [port] [folder of writing]
// It builds and serves its own copy, so nothing has to be running. With a folder of writing (a copy of story) it walks the
// first arc there that opens two others, in place of the small story.
// The phone, the clock and the voice are stand-ins: the voice takes as long as a person would, and says nothing aloud.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './10-bundle-the-game.js';
import { readStory } from '../check/10-read-the-writing.js';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';
import { properName } from '../engine/09-know-the-names.js';
import { sentencesOf } from '../engine/41-split-the-sentences.js';
import { stepToward, distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [SHOTS, PORT = '8791', WRITING] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

let story = tinyHub();
if (WRITING) {
  const all = readStory(WRITING);
  const hub = all.stories.find((s) => s.beats.some((b) => b.opens.length > 1));
  const opened = hub.beats.flatMap((b) => b.opens);
  story = { ...all, stories: [hub, ...all.stories.filter((s) => opened.includes(s.id))], goals: all.goals.filter((g) => !g.thing || [hub.id, ...opened].includes(g.thing.split('/')[0])) };
}
const beats = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
const [first] = story.stories[0].beats;
const opener = story.stories[0].beats.find((b) => b.opens.length > 1);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = mkdtempSync(join(tmpdir(), 'walk-past-'));
bundle(join(site, 'dist'), { story: tinyHub() });
// 20-serve-it-here serves the folder "dist" beside its own folder, so a copy of it serves this one.
const { copyFileSync } = await import('node:fs');
mkdirSync(join(site, 'serve'));
copyFileSync(join(root, 'build', '20-serve-it-here.js'), join(site, 'serve', 'serve.mjs'));
const server = spawn(process.execPath, [join(site, 'serve', 'serve.mjs'), PORT], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('exit', () => reject(new Error(`could not serve on port ${PORT}`))); });

const standIns = `(() => {
  window.__w = null; window.__said = [];
  navigator.geolocation.watchPosition = (ok) => { window.__w = ok; return 1; };
  navigator.geolocation.clearWatch = () => {};
  window.__fix = (lat, lon, speed) => window.__w && window.__w({ coords: { latitude: lat, longitude: lon, accuracy: 8, speed, heading: null }, timestamp: Date.now() });
  let timer = null;
  const voice = { speaking: false, pending: false,
    speak(u) { this.speaking = true; window.__said.push({ text: u.text, at: Date.now() }); timer = setTimeout(() => { this.speaking = false; u.onend && u.onend(); }, u.text.split(/\\s+/).length * 400); },
    cancel() { clearTimeout(timer); this.speaking = false; window.__said.push({ cut: true, at: Date.now() }); } };
  Object.defineProperty(window, 'speechSynthesis', { value: voice, configurable: true });
})();`;

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
try {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await c.addInitScript(standIns);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  if (WRITING) await p.route('**/story.json', (route) => route.fulfill({ json: story }));
  await p.clock.install();

  const text = (sel = '#app') => p.locator(sel).innerText();
  const screenNow = () => p.evaluate(() => window.__trip().screen);
  const ways = () => p.evaluate(() => window.__trip().ways);
  const said = async () => (await p.evaluate(() => window.__said)).filter((x) => !x.cut).map((x) => x.text);
  const cuts = () => p.evaluate(() => window.__said.filter((x) => x.cut).length);
  const wait = (seconds) => p.clock.runFor(seconds * 1000);
  const until = async (fn, seconds = 200) => { for (let i = 0; i < seconds; i++) { if (await fn()) return true; await wait(1); } return fn(); };
  const seen = async () => ((await p.locator('#seen').count()) ? text('#seen') : '');
  const shot = (name) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  let pos = { lat: 40.7308, lon: -73.9973 };
  // A run in steps of 5 m every 2 seconds. `each` looks at every step, and ends the run by returning true.
  const run = async (to, each = async () => false, steps = 400) => {
    for (let i = 0; i < steps && distanceMeters(pos, to) > 1; i++) {
      pos = stepToward(pos, to, 5);
      await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 2.5), [pos]); await wait(2);
      if (await each()) return true;
    }
    return false;
  };
  const along = (from, bearing, meters) => { const b = (bearing * Math.PI) / 180; return { lat: from.lat + (meters * Math.cos(b)) / 111195, lon: from.lon + (meters * Math.sin(b)) / (111195 * Math.cos((from.lat * Math.PI) / 180)) }; };
  // Places come up as the player gets hungry for something new, so wait where you are until those asked for have.
  const readyWays = async (...keys) => { await until(async () => { await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 0), [pos]); const now = (await ways()).map((w) => w.thing); return now.length > 0 && keys.every((k) => now.some((x) => x.startsWith(k))); }, 420); return ways(); };

  await p.goto(`http://localhost:${PORT}/`);
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]'); await p.click('[data-act=useLocation]');
  await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 0), [pos]);
  await p.click('[data-act=beginRun]');
  await run(along(pos, 0, 60), async () => (await screenNow()) === 'choose');
  const at = (await readyWays()).find((w) => w.thing === first.key);
  check('only the arc that nothing has to open is on offer', (await ways()).every((w) => w.thing === first.key), (await ways()).map((w) => w.thing).join(' '));

  // ---- run past, about 45 m to one side ----
  const course = bearingDegrees(pos, at);
  const side = along(at, course + 90, 45);
  const isGlimpse = (t) => sentencesOf(first.glimpse).includes(t);
  let shownAt = null;
  const look = async () => { if (!shownAt && (await seen())) { shownAt = distanceMeters(pos, at); await shot('glimpse'); } return false; };
  await run(side, look);
  await run(along(side, course, 40), look);
  const heard = (await said()).filter(isGlimpse);
  check('running past, the glimpse is told once, and shown', shownAt != null && shownAt <= 61 && heard.length > 0 && new Set(heard).size === heard.length, `${Math.round(shownAt)} m away, ${heard.length} of ${sentencesOf(first.glimpse).length} sentences`);

  // ---- behind: silence about it ----
  await wait(12); // a sentence being spoken finishes
  const soFar = (await said()).length;
  const cutSoFar = await cuts();
  await run(along(side, course, 130));
  const after = (await said()).slice(soFar);
  const about = [first.promise, ...sentencesOf(first.glimpse), at.name];
  check('once it is behind, nothing more is said about it', !after.some((t) => about.some((x) => t.includes(x))), JSON.stringify(after));
  check('and it is off the screen', (await seen()) === '');
  check('no sentence was cut short', (await cuts()) === cutSoFar);
  const still = (await readyWays()).find((w) => w.thing === first.key);
  check('it still waits, at the same place', !!still && still.name === at.name && distanceMeters(still, at) < 1);

  // ---- turn around ----
  let back = false;
  const arrived = await run(at, async () => { if (!back && (await seen())) back = true; return (await screenNow()) === 'found'; });
  check('turning back brings it back', back);
  check('going to it tells the scene', arrived && (await text()).includes(sentencesOf(first.scene)[0]));
  const heardWhole = async (words) => { const all = (await said()).join(' '); return all.includes(sentencesOf(words).join(' ')); };
  check('the scene is told whole', await until(() => heardWhole(first.scene), 120));
  if (first.more) {
    check('staying brings more, said and shown', (await until(() => heardWhole(first.more), 60)) && (await text()).includes(sentencesOf(first.more)[0]));
  }
  const hisName = opener.names.map((id) => story.people.find((x) => x.id === id)).find((x) => properName(x));
  await p.click('[data-act=menu]');
  const early = await text();
  check(`before the name is learned the menu does not have it`, !new RegExp(`\\b${properName(hisName)}\\b`).test(early), properName(hisName));
  await p.click('[data-act=backFromMenu]');

  // ---- on to the storylet that opens two arcs ----
  await p.click('[data-act=moveOn]');
  check('Continue goes on with the walk', await until(async () => (await screenNow()) === 'choose', 200));
  const second = (await readyWays(opener.key)).find((w) => w.thing === opener.key);
  check('the arc goes on', !!second);
  await run(second, async () => (await screenNow()) === 'found');
  // run on at once: the scene is still told whole
  const before = distanceMeters(pos, second);
  await run(along(pos, bearingDegrees(pos, second) + 180, 90), async () => (await screenNow()) === 'choose');
  check('running on, the walk goes on', (await screenNow()) === 'choose', `${Math.round(before)} m, then ${Math.round(distanceMeters(pos, second))} m`);
  check('and the scene is still told whole', await until(() => heardWhole(opener.scene), 120));
  const next = (await readyWays(...opener.opens.map((id) => `${id}/`))).map((w) => w.thing);
  check('two arcs have opened', opener.opens.every((id) => next.some((k) => k.startsWith(`${id}/`))), next.join(' '));
  await shot('ways');
  if (opener.more) {
    check('running on, there is no more of it', !(await heardWhole(opener.more)));
    await run(second, async () => /\S/.test(await seen()) && (await text('#seen')).includes(sentencesOf(opener.more)[0]));
    check('coming back tells more, said and shown', (await seen()).includes(sentencesOf(opener.more)[0]) && (await until(() => heardWhole(opener.more), 60)));
  }

  // ---- the menu ----
  await p.click('[data-act=menu]');
  const menu = await text();
  const things = opener.gives.map((id) => story.things.find((t) => t.id === id).name);
  check('the menu names whoever has been named', new RegExp(`\\b${properName(hisName)}\\b`).test(menu), properName(hisName));
  const strangers = story.people.filter((x) => properName(x) && !opener.names.includes(x.id) && x.seenAs);
  check('and nobody else', !strangers.some((x) => new RegExp(`\\b${properName(x)}\\b`).test(menu)), strangers.map((x) => properName(x)).join(', '));
  check('the menu has what was handed over', things.length > 0 && things.every((t) => menu.toUpperCase().includes(t.toUpperCase())), things.join(', '));
  check('the menu has a line for each scene, with its place', [first, opener].every((b) => menu.includes(b.recap)) && menu.toUpperCase().includes(at.name.toUpperCase()));
  const script = await p.evaluate(() => ({ text: [...document.querySelectorAll('#script p')].map((p) => p.innerText).join(' '), told: JSON.parse(localStorage.getItem('running-story-game')).session }));
  const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu).join(' '); // set like a film script, so without the quotation marks
  const unseen = [script.told.opening, ...script.told.told.map((t) => t.text)].flatMap((t) => t.split('\n\n')).filter((x) => !words(script.text).includes(words(x)));
  check('the script has every word shown so far', script.told.told.length > 3 && !unseen.length, unseen.join(' / '));
  check('whole scenes, not only the talk in them', script.told.told.filter((t) => t.kind === 'scene').length >= 2);
  await shot('menu');
  const kinds = await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('running-story-game')); return g.session.walk.events.map((e) => e.kind); });
  check('the walk is logged: glimpsed, passed, turned back, arrived, returned', ['glimpsed', 'passed', 'turned back', 'arrived', ...(opener.more ? ['returned'] : [])].every((k) => kinds.includes(k)), kinds.join(', '));
  check('no page errors', !errors.length, errors.join('; '));
} finally {
  await browser.close();
  server.removeAllListeners('exit'); server.kill();
  rmSync(site, { recursive: true, force: true });
}
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
