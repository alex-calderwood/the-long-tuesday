// Sightings in a headless browser at 390 px, with a small story of its own: one takes the whole screen after a short distance, standing still
// decides nothing, turning toward it adds its place and tells its scene there, keeping going lets it go. An arc under way is seen once more, a
// storylet opens two arcs, and the name, the thing and the line of talk are in the menu.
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
import { streetsAround, steps } from './25-keep-to-the-streets.mjs';
import { sentencesOf } from '../engine/41-split-the-sentences.js';
import { distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [SHOTS, PORT = '8791', WRITING] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));

let story = tinyHub();
for (const s of story.stories) s.begins = 'anywhere'; // subway stops are far apart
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
bundle(join(site, 'dist'), { story: WRITING ? tinyHub() : story });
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
  const wait = (seconds) => p.clock.runFor(seconds * 1000);
  const until = async (fn, seconds = 200) => { for (let i = 0; i < seconds; i++) { if (await fn()) return true; await wait(1); } return fn(); };
  const seen = async () => ((await p.locator('#seen').count()) ? text('#seen') : '');
  const shot = (name) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  let pos = { lat: 40.7308, lon: -73.9973 };
  const along = (from, bearing, meters) => { const b = (bearing * Math.PI) / 180; return { lat: from.lat + (meters * Math.cos(b)) / 111195, lon: from.lon + (meters * Math.sin(b)) / (111195 * Math.cos((from.lat * Math.PI) / 180)) }; };
  const town = streetsAround([pos]);
  // A run along a path in steps of 5 m every 2 seconds. `each` looks at every step, and ends the run by returning true.
  const run = async (path, each = async () => false) => {
    for (const next of steps(pos, path, 5)) {
      pos = next;
      await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 2.5), [pos]); await wait(2);
      if (await each()) return true;
    }
    return false;
  };
  const sighting = () => p.evaluate(() => (window.__trip().screen === 'sighting' ? window.__trip().sighting : null));
  const UP = 29; // the way the avenues run
  // Goes to what was seen, by the turn.
  const goTo = (s, where = town.turnTo(s)) => run(where, async () => (await screenNow()) === 'found');
  // Runs up the avenue until something is seen.
  const seeNext = async (meters = 2500) => { await run(town.onward(pos, UP, meters), async () => !!(await sighting())); return sighting(); };
  const keepGoing = async (s) => run(town.past(pos, s), async () => (await screenNow()) === 'choose');

  await p.goto(`http://localhost:${PORT}/`);
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]'); await p.click('[data-act=useLocation]');
  await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 0), [pos]);
  await p.click('[data-act=skipAddress]'); await p.click('[data-act=beginRun]');
  await until(async () => (await screenNow()) === 'choose', 20);
  const start = pos;

  // ---- the first one ----
  await run(town.onward(pos, UP, 45));
  check('at first there is only the way to go', (await screenNow()) === 'choose' && !(await ways()).length);
  await wait(600);
  check('ten minutes of standing still bring nothing up', (await screenNow()) === 'choose');
  const at = await seeNext();
  check('after a short distance the first storylet is seen', !!at && at.thing === first.key && distanceMeters(start, pos) >= 60, at && `${at.thing}, ${Math.round(distanceMeters(start, pos))} m on`);
  const shown = await text();
  check('it has the whole screen: where it is, what is seen, and what to do', sentencesOf(first.glimpse).every((x) => shown.includes(x)) && shown.includes(at.name) && ['left', 'right'].includes(at.side) && shown.includes(`Turn ${at.side} on ${at.turn.name} to go there, or keep going.`) && !(await p.locator('.way').count()), shown.replace(/\s+/g, ' '));
  check('and no buttons but the menu and the settings', (await p.locator('#app button').evaluateAll((els) => els.map((e) => e.dataset.act).sort().join(' '))) === 'menu settings');
  check('it comes up well before the corner where the player would turn, with time to read it', distanceMeters(pos, at.turn) >= 50 && distanceMeters(pos, at.turn) <= 250, `${Math.round(distanceMeters(pos, at.turn))} m`);
  check('it is a short walk away', distanceMeters(pos, at) >= 55 && distanceMeters(pos, at) <= 330, `${Math.round(distanceMeters(pos, at))} m`);
  await shot('sighting');
  for (let i = 0; i < 100; i++) { await p.evaluate(([a]) => window.__fix(a.lat, a.lon, 0), [pos]); await wait(3); }
  check('standing still for five minutes, it stays', !!(await sighting()));
  const heardWhole = async (words) => { const all = (await said()).join(' '); return all.includes(sentencesOf(words).join(' ')); };
  check('what is seen is said once, whole', (await heardWhole(first.glimpse)) && (await said()).filter((t) => t === sentencesOf(first.glimpse)[0]).length === 1);

  // ---- turn toward it ----
  await run(town.turnTo(at), async () => (await screenNow()) !== 'sighting');
  check('turning toward it is noticed within a few steps, and its place is on the walking screen', ((await screenNow()) === 'found' || (await ways()).map((w) => w.thing).join() === first.key) && distanceMeters(at.turn, pos) <= 45, `${Math.round(distanceMeters(at.turn, pos))} m from the corner, ${(await ways()).map((w) => w.thing).join(' ')}`);
  await shot('turned-toward');
  const arrived = (await screenNow()) === 'found' || await goTo(at, town.to(pos, at));
  check('going to it tells the scene', arrived && (await text()).includes(sentencesOf(first.scene)[0]));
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
  // the next storylet of the arc, kept going past the first time
  const missed = await seeNext();
  check('the arc goes on', !!missed && missed.thing === opener.key, missed && missed.thing);
  await wait(15); // what is being said finishes
  const soFar = (await said()).length;
  await keepGoing(missed);
  check('keeping going, the walk goes on without it', (await screenNow()) === 'choose' && !(await ways()).length);
  await run(town.onward(pos, UP, 15));
  const after = (await said()).slice(soFar);
  check('and nothing more is said about it', !after.some((t) => [opener.promise, ...sentencesOf(opener.glimpse), missed.name].some((x) => t.includes(x))), JSON.stringify(after));
  const second = await seeNext();
  check('an arc under way is seen once more', !!second && second.thing === opener.key, second && `${second.thing} at ${second.name}`);
  await goTo(second);
  // run on at once: the scene is still told whole
  const before = distanceMeters(pos, second);
  await run([along(pos, bearingDegrees(pos, second) + 180, 90)], async () => (await screenNow()) === 'choose');
  check('running on, the walk goes on', (await screenNow()) === 'choose', `${Math.round(before)} m, then ${Math.round(distanceMeters(pos, second))} m`);
  check('and the scene is still told whole', await until(() => heardWhole(opener.scene), 120));
  if (opener.more) {
    check('running on, there is no more of it', !(await heardWhole(opener.more)));
    await run([second], async () => /\S/.test(await seen()) && (await text('#seen')).includes(sentencesOf(opener.more)[0]));
    check('coming back tells more, said and shown', (await seen()).includes(sentencesOf(opener.more)[0]) && (await until(() => heardWhole(opener.more), 60)));
  }

  // ---- the two arcs it opened ----
  const one = await seeNext();
  const arcOf = (s) => (s ? s.thing.split('/')[0] : '');
  check('what it opened is seen next', opener.opens.includes(arcOf(one)), one && one.thing);
  await keepGoing(one);
  const gone = await p.evaluate(() => JSON.parse(localStorage.getItem('running-story-game')).session.gone);
  check('a new arc that was passed is gone for the walk', gone.includes(arcOf(one)), gone.join(' '));
  const other = await seeNext();
  check('and something else can still be seen', !!other && arcOf(other) !== arcOf(one), other && other.thing);
  if (other) await keepGoing(other);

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
  const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu).join(' '); // what is said stands under a name, without the quotation marks
  const unseen = [script.told.opening, ...script.told.told.map((t) => t.text)].flatMap((t) => t.split('\n\n')).filter((x) => !words(script.text).includes(words(x)));
  check('the script has every word shown so far', script.told.told.length > 3 && !unseen.length, unseen.join(' / '));
  check('whole scenes, not only the talk in them', script.told.told.filter((t) => t.kind === 'scene').length >= 2);
  await shot('menu');
  const kinds = await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('running-story-game')); return g.session.walk.events.map((e) => e.kind); });
  check('the walk is logged: glimpsed, passed, arrived, returned', ['glimpsed', 'passed', 'arrived', ...(opener.more ? ['returned'] : [])].every((k) => kinds.includes(k)), kinds.join(', '));
  check('no page errors', !errors.length, errors.join('; '));
} catch (e) {
  bad.push(`it stopped: ${e.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server.removeAllListeners('exit'); server.kill();
  rmSync(site, { recursive: true, force: true });
}
console.log('PASS', ok.length); ok.forEach((x) => console.log('  ok  ', x));
console.log('FAIL', bad.length); bad.forEach((x) => console.log('  BAD ', x));
process.exit(bad.length ? 1 : 0);
