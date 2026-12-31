// Wires the screens to the story engine. All the writing comes from story.json, built from story.
import { screens, esc, againFor, MAP_BUSY } from './50-draw-the-screens.js';
import { addRoute } from '../trip/60-suggest-from-past-routes.js';
import { cropToDrawing } from './48-draw-the-parts.js';
import { barLength, turnDial } from './44-draw-the-compass.js';
import * as S from '../engine/30-play-the-session.js';
import { groupLevel } from '../engine/10-judge-the-group.js';
import { planTurns } from '../engine/10-judge-the-group.js';
import { spreadLines } from '../engine/60-time-the-narration.js';
import * as P from '../engine/32-keep-the-places.js';
import { useRita, sayNow } from '../engine/44-choose-the-words.js';
import * as H from '../engine/78-pick-a-sighting.js';
import { keepWaiting, reachPlace } from '../engine/79-keep-places-waiting.js';
import { nextWalkOpening } from '../engine/76-pick-the-opening.js';
import { addReading, walkOf, steadyCourse } from '../engine/08-log-the-walk.js';
import { speak, wakeVoice, drop, setMuted, isMuted, stop, isSpeaking, canSpeak, narrator, pickNarrator, nextNarrator, loadRecordings, wakeRecordings, readySoon, reader, pickReader, nextReader, readerSample } from './20-speak-aloud.js';
import { makeUpdater, isSafeMoment } from './80-update-itself.js';
import { watchSpeed, browserKind, beginLine } from './30-feel-the-pace.js';
import { GAME_NAME } from './05-name-the-game.js';
import { saveGame, loadGame, forgetGame, usePretendKey, loadOpeningHistory, saveOpeningHistory, loadRoutes, saveRoutes } from './40-keep-the-session.js';
import { makeMap } from './70-load-the-map.js';
import { newNav, step, withOptions, withWays, withNowhere, withHeading } from '../navigation/60-follow-the-walk.js';
import { tileKey } from '../navigation/20-read-the-tiles.js';
import { candidates, MAX_RADIUS, hasArrived } from '../navigation/30-pick-the-targets.js';
import { watchPlaces } from '../navigation/65-pass-the-places.js';
import { watchSighting } from '../navigation/66-watch-a-sighting.js';
import { sayMilestone, sayStop, sayWhere, sayChoice, HERE_METERS } from '../navigation/50-say-it-short.js';
import { newTelling, hear, newMove, watchMove, SCENE_METERS } from '../navigation/70-move-on.js';
import { sightFinder, looseDirection, aimIsOld, aimNow } from '../navigation/32-look-ahead.js';
import { formatDistance, useUnits, unitsNow, unitsFor } from '../navigation/10-measure-the-ground.js';
import { turnFor, northFor, headWay, foundHtml } from './50-draw-the-screens.js';
import { makeMusic } from './25-play-music.js';
import { makeSounds } from './26-make-the-sounds.js';
import { showPickMap } from './58-pick-on-the-map.js';
import { makeTiltMap, mapHeight } from './59-show-mini-maps.js';
import { locationAnswer, planWalk, keyboardInset, isStep } from './52-set-up-a-run.js';
import { SAMPLE } from '../backstage/10-pretend-a-walker.js';
import { stillTyping, looksLikeAddress } from '../trip/12-look-up-the-address.js';
import * as G from '../engine/80-keep-the-goals.js';
import { routeLegs, routeTrouble, loopNow, marked, bestOrder, readDraft, MOST_PLACES } from '../trip/50-lay-out-the-route.js';
import { makeDraggable, moveItem } from './51-drag-to-reorder.js';
import { makeRoutes } from './75-find-a-destination.js';
import { makeDom, moveBetween, movesBetween, storyMoves, kindFor } from './55-move-between-screens.js';
import { DEST, STOP, CLEAR_OF_DEST, newTrip, upgradeTrip, nextWay, reachedStop, armedHome, nameAhead, placeKept, placesAhead, metersInAll } from '../trip/40-keep-the-destination.js';
import { distanceMeters, bearingDegrees, compassWord } from '../navigation/10-measure-the-ground.js';

const app = document.getElementById('app');
// ?pretend=1 is the test walk (backstage): a pretend position, and a saved game of its own.
const testGame = new URLSearchParams(location.search).get('pretend') === '1'; // from the page behind the game: a saved game of its own
let pretending = false; // whether the location is simulated now
let phone = {}; // what stands in for the browser when asking for location

let story;
let session = null;
let screen = 'landing';
let settings = { pace: 2.2, dumbbells: 2, setupPlayers: ['Player 1'], units: unitsFor(navigator.language) };
useUnits(settings.units);
let gps = { status: 'idle', speed: null, at: 0, pos: null, coords: null };
let scene = null; // the scene on screen: how its telling is going, and how far you have walked on
let tmp = {};
let timer = null;
let stopGps = null;
let wake = null;
let saved = null;
let nav = null; // the walk, while you are choosing by walking
let mapData = null, mapIsLive = false; // the map around you, and whether it is the live one, outside the game's own
let navCell = null;
let tiltMap = null; // the walking map, one for each walk
function showMap({ still = reducedMotion() } = {}) {
  const slot = walking() && screen === 'choose' && app.querySelector('#tilt-slot');
  if (!slot) return;
  slot.hidden = false; // to be measured
  const strip = parseFloat(document.documentElement.style.getPropertyValue('--strip')) || 0, bar = app.querySelector('.bottom-bar');
  slot.style.height = `${mapHeight({ view: window.innerHeight, top: slot.getBoundingClientRect().top + window.scrollY, bar: bar ? bar.offsetHeight : 0, strip, opening: session.round === 1 && !!session.opening })}px`;
  (tiltMap ||= makeTiltMap(document)).show(slot, nav, mapData && mapData.streets, { still });
}
let passing = null; // the places already told near you (navigation/65)
let watching = null; // what you are doing about the Sighting (navigation/66)
let comingBack = new Set(); // places already told that you have turned back toward
let compassOn = false;
const map = makeMap();
// Where to, set before a walk. results and note: what the search shows.
const routes = makeRoutes(map);
// The route: its places in order, and whether it comes back to the start. loop is what was chosen last.
let draft = { places: [], loop: true, query: '', results: [], note: '' };
const fromHere = () => shared || pretending; // the walk starts where you are
const theRoute = () => ({ shared: fromHere(), places: draft.places, loop: draft.loop, here: gps.pos });
// Why the route cannot be walked as it stands: 'far', 'here', 'empty' (no location and nowhere to start), or null.
const cannotGo = () => (!fromHere() && !draft.places.length ? 'empty' : routeTrouble(routeLegs({ ...theRoute(), loop: loopNow(theRoute()) }))?.why ?? null);
let shared = false, noLocation = ''; // what was answered at the location step, and why a location that was asked for did not come
let beginning = false;
let lastAt = null; // where the last walk ended: a walk with no location starts there
let spot = null; // what was tapped on the map a destination is picked from
let build = ''; // the commit this page was made from, for the credits
let dev = false; // dev mode: the settings link to the page behind the game
const music = makeMusic(), sounds = makeSounds();

const onRun = () => !!(session && session.mode === 'run');
const walking = () => !!(onRun() && ['choose', 'sighting'].includes(screen) && nav);
const atScene = () => screen === 'found';
// Browsers on computers know the event too, but no reading ever comes: a compass is in something you hold.
const hasCompass = () => typeof window.DeviceOrientationEvent !== 'undefined' && navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
let past = null; // the places of earlier walks, as the phone keeps them
const view = () => ({ past, units: unitsNow(), pretending, shared, noLocation, trip: draft, music: music.isOn(), sounds: sounds.isOn(), narrator: narrator(), reader: reader(), dev, build, nav: walking() ? nav : null, canCompass: hasCompass() && !pretending, browser: browserKind(navigator.userAgent), story, session, settings, tmp, gps, saved, muted: isMuted() });
// Updating: a newer build reloads the page while nothing is being read, and the session picks up where it was.
const RESUME_FLAG = testGame ? 'running-story-resume-pretend' : 'running-story-resume';
const updater = makeUpdater({
  fetchVersion: async () => (await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })).json(),
  safe: () => isSafeMoment({ screen, walkingFix: !!(nav && nav.pos), speaking: isSpeaking(), busy: !!timer }),
  save: () => { persist(); try { if (session && session.phase !== 'ended') sessionStorage.setItem(RESUME_FLAG, '1'); } catch { /* fine */ } },
  reload: () => location.reload(),
});
const wallNow = Date.now.bind(Date); // taken before the test walk speeds up Date.now
// savedAt, at (the game's own clock, which runs faster in a simulated walk) and ways are for the page behind the game: which saved game is
// newer, and what waits where on its map. The game reads neither.
const ways = () => (nav && nav.phase === 'ready' ? nav.options.filter((o) => o.thing !== DEST && o.thing !== STOP).map((o) => ({ key: o.thing, kind: o.kind, name: o.name, lat: o.lat, lon: o.lon })) : []);
const persist = () => saveGame({ settings, music: music.isOn(), sounds: sounds.isOn(), muted: isMuted(), mode: session && session.mode, savedAt: wallNow(), simulated: pretending && !(session && session.chair), ahead: Math.max(0, Date.now() - wallNow()), at: Date.now(), session: session && { ...session, ways: ways() }, lastAt, tripDraft: { places: draft.places, loop: draft.loop } });

function render() {
  if (holding) return; // a row is in the player's hand: the page is drawn when it is let go
  if (covering) return; // the old page is still going; the new one is drawn once it is covered
  const typing = document.activeElement && document.activeElement.id === 'to-q' ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  document.body.classList.toggle('dark', walking()); app.innerHTML = screens[screen](view());
  showMap();
  for (const svg of app.querySelectorAll(':is(.place-card, .sighting) .drawing .icon svg')) cropToDrawing(svg);
  // Drawing the screen again must not take the search field away from somebody typing in it.
  if (typing) { const q = document.getElementById('to-q'); if (q) { q.focus({ preventScroll: true }); q.setSelectionRange(...typing); fieldToTop(); } }
  const middle = gps.pos || (shared ? null : startAt());
  if (screen === 'pickMap' && middle) showPickMap(app, { pos: middle, start: !shared && !draft.places.length, marks: marked(theRoute()), load: async (lat, lon, onPart) => (await map.around(lat, lon, SPOT_METERS, { onPart })).data, onPick: (s) => { spot = s; } });
}
// Where a walk with no location would start now.
const startAt = () => planWalk({ shared: false, places: draft.places, loop: true, last: lastAt, sample: SAMPLE }).start;
// A step of setting up slides up into place from below (step-up, in the style sheet).
function stepUp() { app.classList.remove('step-up'); void app.offsetWidth; app.classList.add('step-up'); }
app.addEventListener('animationend', (ev) => { if (ev.target === app) app.classList.remove('step-up'); });
// The keyboard covers the page without shrinking it: the address step is fitted to what still shows.
function fitKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const typing = !!(document.activeElement && document.activeElement.id === 'to-q');
  const was = document.body.classList.contains('keyboard');
  const up = keyboardInset({ inner: window.innerHeight, height: vv.height, typing, scale: vv.scale }) > 0;
  document.body.classList.toggle('keyboard', up);
  document.documentElement.style.setProperty('--shown-top', `${vv.offsetTop}px`);
  document.documentElement.style.setProperty('--shown-height', `${vv.height}px`);
  if (up && !was) fieldToTop();
}
// With the keyboard up there is little room: the places already chosen scroll away above the field, so that it and its results show.
function fieldToTop() {
  const q = document.getElementById('to-q'), find = q && q.closest('.find');
  if (find && document.body.classList.contains('keyboard')) find.scrollTop += q.getBoundingClientRect().top - find.getBoundingClientRect().top;
}
if (window.visualViewport) for (const type of ['resize', 'scroll']) window.visualViewport.addEventListener(type, fitKeyboard);
// Every change of page moves (55). While the old page is being covered nothing is drawn, or a location reading would show the new one early.
const motion = makeDom(document, app);
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let moving = false, moves = 0, covering = false;
const cameFrom = {}; // for each page, the one that led to it: going there is going back
// Two frames: the first draws the page, the second starts after it is on the glass. A hidden page gets no frames, so there is a limit.
const painted = () => new Promise((r) => { setTimeout(r, 200); requestAnimationFrame(() => requestAnimationFrame(r)); });
const settle = () => { if (covering) return; render(); window.scrollTo(0, 0); };
const SPOT_METERS = 1500; // how much map is loaded around the middle of the map a destination is picked from
function go(name) {
  clearTimer(); tmp.addingPlayer = false;
  // There is nothing to walk to in lifting: the engine puts forward the beat it ranks first. No button picks.
  if (name === 'choose' && !onRun() && session && session.phase === 'choose' && session.offer && session.offer.length) {
    const key = session.offer[0];
    session = S.chooseLead(session, key, 'rank');
    const b = S.beatOf(story, key);
    setUpWorkoutEffort(); tmp.effort.glimpse = sayNow(session, story, b.story, b.glimpse); session = P.noteTold(session, story, 'glimpse', { thing: key }, tmp.effort.glimpse); speak(`${tmp.effort.ex.name}. ${tmp.effort.glimpse}`, { queue: true });
    persist(); name = 'effort';
  }
  const from = screen;
  screen = name;
  if (atScene()) watchScene();
  // Choosing by walking: a fresh walk each round, kept while you look at the menu and come back.
  const fresh = ['choose', 'sighting'].includes(name) && onRun() && (!nav || nav.round !== session.round);
  if (fresh) { nav = { ...newNav(), round: session.round, loose: nav && nav.loose }; }
  if (onRun() && (['choose', 'sighting'].includes(name) || atScene())) keepAwake(); // a sleeping screen stops the location readings
  // A phone standing still may send nothing more, so the walk starts from the last reading.
  if (fresh && gps.coords) onFix(gps.coords);
  const back = cameFrom[from] === name;
  if (back) delete cameFrom[from]; else if (from !== name) cameFrom[name] = from;
  if (moving || !movesBetween(from, name)) { settle(); return; } // while the old page is being covered this waits, and the last page asked for is drawn
  app.classList.remove('step-up');
  if (isStep(name)) { settle(); stepUp(); return; }
  moving = true;
  const reduced = reducedMotion();
  covering = !reduced;
  const uncover = () => { covering = false; settle(); };
  const kind = storyMoves(from, name) ? kindFor(moves++) : 'wipe';
  if (!reduced) sounds.swoosh(kind, back);
  moveBetween({ dom: motion, render: uncover, kind, back, reduced, painted, wait: (ms) => new Promise((r) => setTimeout(r, ms)) }).catch(uncover).finally(() => { moving = false; });
}

// ---------- a scene ----------
// Nothing on screen goes away because time has passed. A scene stays until "Continue", or until you walk on; then it stays under the arrows.
// The telling is timed only to know when there is room to tell more.
function watchScene() {
  const same = scene && scene.screen === screen && scene.round === session.round && scene.startedAt === session.startedAt;
  const text = [session.last.text, session.last.more].filter(Boolean).join(' ');
  const move = same ? scene.move : newMove(tmp.place ? { place: tmp.place, at: gps.pos } : {});
  scene = { screen, round: session.round, startedAt: session.startedAt, telling: newTelling(text, Date.now()), move };
}
// The opening is told over the first thing there is to do, so nobody is left at the start with nothing to go on.
function beginStory() {
  session = S.begin(session, story); persist();
  speak(session.opening); go('choose');
}
const STAY_METERS = 30;
function moveOn(walked = false) {
  const last = session.last;
  const reading = walked ? { name: last.storyName, text: [last.text, last.more].filter(Boolean).join('\n\n') } : null;
  scene = null; tmp.place = null;
  session = { ...session, reading };
  if (S.nothingLeft(session, story)) { endStory(reading); return; }
  session = H.sawSomething(S.nextRound(session, story)); persist(); go('choose');
}
setInterval(() => {
  if (!atScene() || !scene) return;
  const now = Date.now();
  scene.telling = hear(scene.telling, { voice: !isMuted() && canSpeak(), speaking: isSpeaking(), now });
  const over = scene.telling.overAt;
  // Told to the end and still here: there may be more to see.
  const place = tmp.place || (session.places || []).find((x) => session.last && x.key === session.last.key); // none when lifting
  if (over != null && P.hasMore(session, story, session.last.key) && (!place || (gps.pos && distanceMeters(gps.pos, place) <= STAY_METERS))) {
    const more = P.tellMore(session, story, session.last.key, now);
    session = more.session; persist(); render();
    speak(more.text, { queue: true, about: session.last.key, whole: true });
    scene.telling = newTelling(more.text, now);
    return;
  }
}, 250);
// The story ends: by "End the walk", at the destination, or with nothing left to tell.
// reading: the scene you were in the middle of, if walking on from it is what ended the story.
function endStory(reading = null) {
  endChair();
  session = { ...S.finishStory(G.dropGoal(session, story), story), reading };
  scene = null; persist(); go('ended'); speakEnding();
}

function clearTimer() { if (timer) clearInterval(timer); timer = null; if (wake) { try { wake.release(); } catch { /* ignore */ } wake = null; } }
async function keepAwake() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch { /* not allowed: fine */ } }
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

// What is told at a place is told whole, even to somebody who runs on. A sentence already being spoken finishes first.
const tellHere = (...texts) => speak(texts.filter(Boolean).join(' '), { quiet: true, about: session.last.key, whole: true });
const speakFound = () => tellHere(session.last.text);
// Queued, so nothing being told is cut off.
function speakEnding() { speak([session.ending.before, session.ending.text].filter(Boolean).join('\n\n'), { queue: true }); }

// ---------- effort: workout ----------
function setUpWorkoutEffort() {
  const ex = S.moveFor(story, session.current);
  tmp.reports = {};
  tmp.effort = { kind: 'workout', ex, turns: planTurns(session.players, settings.dumbbells), turn: 0, remaining: ex.seconds, started: false, between: false, last: 0, schedule: spreadLines(ex.seconds, ex.lines), spoken: 0, said: [] };
}
function tickWorkout() {
  const e = tmp.effort;
  const now = performance.now();
  e.remaining -= Math.min(1, (now - e.last) / 1000);
  e.last = now;
  const elapsed = e.ex.seconds - e.remaining;
  while (e.spoken < e.schedule.length && elapsed >= e.schedule[e.spoken].at) { const line = e.schedule[e.spoken].text; e.said.push(line); session = P.noteTold(session, story, 'line', { thing: session.current }, line); speak(line); const el = document.getElementById('lines'), p = document.createElement('p'); p.textContent = line; if (el) el.append(p); e.spoken++; }
  setText('clock', mmss(e.remaining));
  if (e.remaining <= 0) {
    clearTimer();
    if (e.turn + 1 < e.turns.length) {
      e.turn += 1; e.started = false; e.between = true; speak('Pass the weights.'); render();
    } else { speak('Time is up. How did the set go?'); go('report'); }
  }
}

function runTheClock() { tmp.effort.last = performance.now(); keepAwake(); timer = setInterval(tickWorkout, 250); }

// ---------- actions ----------
const actions = {
  enter() { go('home'); },
  home() {
    stop(); endGps(); endChair(); nav = null;
    // Left in the middle: "Continue" picks up from here, not from how the page first loaded.
    if (session && session.phase !== 'ended') saved = { mode: session.mode, session };
    go('home');
  },
  menu() { if (screen === 'menu') return; tmp.menuBack = screen; tmp.setRunning = !!timer; go('menu'); },
  backFromMenu() { go(tmp.menuBack || 'home'); if (tmp.setRunning && screen === 'effort') runTheClock(); }, // a set waits while you look
  // The only place the phone's location is first asked for: a tap on "Share my location". The same tap asks an iPhone for its motion.
  useLocation() {
    startCompass();
    if (gps.pos) { located({ shared: true }); return; }
    startGps(); render();
  },
  notNow() { located({ shared: !!pretending }); }, // on the test page the pretend position is the location
  // The solid button takes the route as it stands; the quieter one takes the other kind of walk. A route that cannot be walked stays, and says why.
  goRoute(el) { draft.loop = el.dataset.loop === '1'; persist(); if (cannotGo()) render(); else go('stepPace'); },
  toAddress() { go('stepRoute'); },
  compass() { compassOn = false; startCompass(); },
  tryAgain() { startGps(); if (!pretending) startCompass(); nav = { ...newNav(), round: session.round }; render(); },
  settings() { if (screen === 'settings') return; tmp.flipped = null; tmp.settingsBack = screen; tmp.settingsRunning = !!timer; go('settings'); },
  backFromSettings() { go(tmp.settingsBack || 'home'); if (tmp.settingsRunning && screen === 'effort') runTheClock(); },
  // flipped: the switch just tapped, which draws itself changing.
  // The same walk goes on, on the same screen. Only where the location comes from changes.
  async pretend() { if (pretending && session && session.chair) session = { ...session, chair: null }; await simulate(!pretending, gps.pos); persist(); tmp.flipped = 'pretend'; render(); },
  units() { useUnits(unitsNow() === 'meters' ? 'feet' : 'meters'); settings.units = unitsNow(); persist(); render(); },
  sounds() { sounds.setOn(!sounds.isOn()); sounds.press(); persist(); tmp.flipped = 'sounds'; render(); },
  music() { music.setOn(!music.isOn()); persist(); tmp.flipped = 'music'; render(); },
  mute() { setMuted(!isMuted()); persist(); tmp.flipped = 'mute'; render(); },
  // The next good voice on this device, which says a line so that it can be heard.
  narrator() { settings.narrator = nextNarrator(); persist(); render(); speak(reader() ? 'This is how the directions will sound.' : 'This is how the story will sound.'); },
  // Who reads the story: the recorded voices, or the device's own.
  reader() { settings.reader = nextReader(); persist(); render(); speak(readerSample()); },
  credits() { tmp.creditsBack = screen; tmp.ericFirst = Math.random() < 0.5; go('credits'); },
  backFromCredits() { go(tmp.creditsBack || 'settings'); },
  runSetup() { noLocation = ''; go('stepLocation'); },
  workoutSetup() { go('workoutSetup'); },
  async resume() {
    if (beginning) return;
    session = S.carryOn(saved.session);
    // A simulated walk carries on where the walker was, and the phone is asked for nothing.
    if (session.mode === 'run' && session.chair) { if (!await takeChair(walkEnd(session) || session.chair)) return; }
    else if (session.mode === 'run') { startGps(); startCompass(); }
    if (session.phase === 'opening') { beginStory(); return; } // saved by an older build, which stopped at the opening
    go({ choose: onRun() && H.undecided(session) ? 'sighting' : 'choose', found: 'found', ended: 'ended' }[session.phase]);
  },
  // The last step. With a location the walk is real; without one it is simulated, and the phone is asked for nothing.
  async beginRun() {
    if (beginning || cannotGo()) return;
    wakeVoice(); // in the tap, before anything is waited for
    if (shared && !pretending && !gps.pos) return;
    const { trip, start } = planWalk({ ...theRoute(), here: gps.pos || lastAt || SAMPLE, last: lastAt, sample: SAMPLE });
    if (start && !await takeChair(start)) return;
    // A loop has no place to name in the opening: it is told as a walk with no destination is.
    const dest = trip && !trip.dest.home ? trip.dest : null;
    const startedAt = Date.now();
    const { opening, history } = nextWalkOpening(story, { dest, startedAt }, loadOpeningHistory());
    session = S.startSession(story, { mode: 'run', dest, now: startedAt, opening });
    if (start) session = { ...session, chair: start };
    saveOpeningHistory(history);
    past = addRoute(loadRoutes(), draft.places); if (draft.places.length) saveRoutes(past);
    mapData = null; tiltMap = null; nav = null;
    if (trip) session = { ...session, trip: newTrip(trip.dest, trip.stops) };
    passing = null; watching = null; comingBack = new Set();
    beginStory();
  },
  beginWorkout() {
    session = S.startSession(story, { mode: 'workout', players: settings.setupPlayers });
    beginStory();
  },
  addSetupPlayer() {
    const el = document.getElementById('newname');
    const n = (el.value || '').trim() || `Player ${settings.setupPlayers.length + 1}`;
    if (settings.setupPlayers.length < S.MAX_PLAYERS) settings.setupPlayers.push(n);
    persist(); render();
  },
  removeSetupPlayer(el) { settings.setupPlayers.splice(Number(el.dataset.i), 1); persist(); render(); },
  async pickDest(el) {
    const r = draft.results[Number(el.dataset.i)];
    if (!r) return;
    draft.note = 'Searching.'; draft.results = []; render();
    const d = await routes.resolve(r, gps.pos || startAt());
    if (!d) { draft.note = 'No results.'; render(); return; }
    headTo(d);
  },
  pickAgain(el) {
    const c = againFor(view())[Number(el.dataset.i)];
    if (!c) return;
    stopFinding();
    draft = { ...draft, places: [...draft.places, ...c.places].slice(0, MOST_PLACES), results: [], note: '', query: '' }; persist(); render();
  },
  pickMap() { spot = null; go('pickMap'); },
  backToSetup() { go('stepRoute'); },
  useSpot() { if (!spot) return; go('stepRoute'); headTo(placeKept(spot)); },
  removePlace(el) { draft.places = draft.places.filter((_, i) => i !== Number(el.dataset.i)); persist(); render(); },
  bestOrder() { draft.places = bestOrder(theRoute()); persist(); render(); },
  startEffort() {
    const e = tmp.effort;
    e.started = true; e.between = false; e.last = performance.now(); e.spoken = 0; e.said = [];
    e.remaining = e.ex.seconds;
    render(); runTheClock();
  },
  moveOn() { stop(); moveOn(); },
  setDone() { clearTimer(); stop(); go('report'); },
  report(el) { tmp.reports[el.dataset.player] = el.dataset.level; render(); },
  addPlayerPrompt() { tmp.addingPlayer = true; render(); const i = document.getElementById('newname'); if (i) i.focus(); },
  addPlayer() {
    const el = document.getElementById('newname');
    session = S.addPlayer(session, el.value);
    tmp.addingPlayer = false; persist(); render();
  },
  doneReport() {
    const levels = session.players.map((p) => tmp.reports[p.id]);
    const level = groupLevel(levels);
    session = S.finishEffort(session, story, level);
    persist(); go('found'); speakFound();
  },
  endWalk() { stop(); endStory(); },
  again() { stop(); endGps(); nav = null; forgetGame(); session = null; saved = null; persist(); go('home'); },
};

// The browser allows sound only after a tap, so the first one anywhere starts the music. The voice turns it down.
document.addEventListener('click', (ev) => { wakeRecordings(); music.tap(); sounds.tap(); if (ev.target.closest('button:not(:disabled), a[href], summary')) sounds.press(); }, true);
document.addEventListener('visibilitychange', () => { music.hide(document.hidden); sounds.hide(document.hidden); });
// A Sighting and a scene have music of their own, which goes on until they have been read. The menu and the settings leave it as it is.
let inScene = false;
setInterval(() => { const speaking = isSpeaking(); inScene = ['sighting', 'found'].includes(screen) || (inScene && (screen === 'choose' ? speaking : ['menu', 'settings', 'credits'].includes(screen))); music.scene(inScene); music.underVoice(speaking); sounds.underVoice(speaking); }, 250);

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el, ev);
});
app.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-set]');
  if (!el) return;
  const k = el.dataset.set;
  if (k === 'pace') settings.pace = Number(el.value);
  if (k === 'dumbbells') settings.dumbbells = Number(el.value);
  persist();
});
// Typing a destination: up to five results, nearest first, without redrawing the field you are typing in.
// One lookup at a time: typing on gives up the one before, so a slow service is never left answering old questions while yours waits.
let findTimer = null, finding = null;
const showFound = (results, note) => { draft.results = results; draft.note = note; const list = document.getElementById('to-list'); if (list) list.innerHTML = foundHtml(draft, againFor(view())); fieldToTop(); };
// A lookup still to come, or on its way, is given up: what it would have said is no longer wanted.
function stopFinding() { clearTimeout(findTimer); if (finding) finding.abort(); finding = null; }
app.addEventListener('input', (ev) => {
  if (ev.target.id !== 'to-q') return;
  const q = draft.query = ev.target.value;
  stopFinding();
  if (stillTyping(q)) { showFound([], ''); return; }
  showFound([], 'Searching.');
  findTimer = setTimeout(async () => {
    const mine = finding = new AbortController();
    const results = await routes.find(q, gps.pos, mine.signal);
    if (finding !== mine) return;
    finding = null;
    showFound(results, results.length ? '' : results.busy ? 'A lot of addresses have been looked up today. Try again later, or choose on the map.' : results.failed ? 'Address search is not available right now. Try again, or choose on the map.' : gps.pos ? 'No results within 20 km of you.' : 'No results.');
  }, looksLikeAddress(q) ? 700 : 400); // an address goes to a shared public service, so wait for a pause in typing
});
// A destination has been picked, by name or on the map.
function headTo(place) {
  draft = { ...draft, places: [...draft.places, place].slice(0, MOST_PLACES), results: [], note: '', query: '' }; persist(); render();
}
let holding = false; // a row of the route is being dragged
makeDraggable(app, {
  move: (from, to) => { draft.places = moveItem(draft.places, from, to); persist(); render(); },
  hold: (on) => { holding = on; if (!on) render(); },
});
app.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'newname') {
    const b = app.querySelector('[data-act="addSetupPlayer"], [data-act="addPlayer"]');
    if (b) b.click();
  }
});

document.addEventListener('visibilitychange', () => { if (!document.hidden && (timer || walking() || (onRun() && atScene()))) keepAwake(); });

function startGps() {
  endGps();
  // The first reading also starts the map loading, so it is there or on its way when the walk needs it.
  stopGps = watchSpeed((speed, at, coords) => {
    gps.speed = speed; gps.at = at;
    if (!coords) return;
    const first = !gps.pos;
    gps.coords = coords; gps.pos = { lat: coords.latitude, lon: coords.longitude };
    if (first) map.around(gps.pos.lat, gps.pos.lon);
    if (first && screen === 'pickMap') render();
    // Searched before anybody knew where you are: look again, near you.
    if (first && draft.query) { const q = document.getElementById('to-q'); if (q) q.dispatchEvent(new Event('input', { bubbles: true })); }
    if (screen === 'stepLocation') located(locationAnswer('granted', true));
    onFix(coords);
  }, (status) => {
    if (gps.status === status) return; // said again with every reading: nothing on the screen has changed
    gps.status = status;
    // Refused at the first step: the setup carries on without a location, and says so on the next step.
    const answer = locationAnswer(status, false);
    if (screen === 'stepLocation' && answer) { located(answer); return; }
    if (walking() && nav.phase === 'finding' && !nav.pos && !['asking', 'granted'].includes(status)) { nav = withNowhere(nav, 'nogps'); }
    if (screen === 'stepLocation' || walking()) render();
  }, phone);
}
// The location step is answered: on to the address.
function located({ shared: yes, why = '' }) {
  shared = yes; noLocation = why;
  if (!yes) endGps();
  go('stepRoute');
}
// Starts the walker for a walk with no location. Until it is there no other tap starts a walk, and without it none does: the phone is never asked
// for a location the player did not offer.
async function takeChair(from) {
  beginning = true;
  try { await simulate(true, from, { player: true }); } finally { beginning = false; }
  if (pretending) startGps();
  return pretending;
}
// A simulated walk that was asked for by "Not now" ends with the walk, or when it is left.
function endChair() { if (pretending && session && session.chair) { endGps(); simulate(false); } }
const walkEnd = (s) => (s && s.walk && s.walk.path && s.walk.path.at(-1)) || null;
// Turns the simulated location on or off. from: where the player is, so that a walk goes on from there.
let changing = false;
async function simulate(on, from, { player = false } = {}) {
  if (changing || on === pretending) return;
  changing = true;
  try {
    if (on) {
      const { startPretend } = await import('../backstage/20-show-the-strip.js');
      phone = startPretend(() => (nav ? [...nav.options, ...(nav.loose ? [nav.loose] : [])] : []), () => ({ found: 'scene', sighting: 'sighting' }[screen] || ''), { from, player, loose: () => (nav && nav.loose) || null, choosing: () => (screen === 'sighting' && nav ? nav.options.findIndex((o) => o.thing !== DEST && o.thing !== STOP && !o.waiting) : -1), turn: () => (H.sightingOf(session) || {}).turn || null, streets: () => mapData && mapData.streets });
    } else { phone.stop(); phone = {}; }
    pretending = on;
    if (stopGps) startGps();
  } finally { changing = false; }
}
function endGps() { if (stopGps) stopGps(); stopGps = null; gps = { status: 'idle', speed: null, at: 0, pos: null, coords: null }; }

// Reached the destination: the story ends there, the way "End the walk" ends it.
function arriveDest() {
  session = { ...session, trip: { ...session.trip, arrivedAt: Date.now() } };
  stop();
  endStory();
}

// ---------- choosing by walking ----------
// The screen has one thing: the destination, or with none a loose direction. After a short distance something close by takes over the screen,
// a Sighting (engine/78-pick-a-sighting). Turn toward it, and it is added under the destination; keep going, and it is gone.
const AROUND_METERS = 1400; // how much map is kept around the player
const WIDE_WAIT_MS = 8000;
const FEW_PLACES = 10;
const BUSY_AGAIN_MS = 5 * 60000;
// A refusal can come at the start or as the walker crosses into a new block. Keep the ways already offered.
// The timer belongs to this navigation only. A new walk or round leaves it behind, and it never goes in a save.
function waitForMap() {
  if (!nav.busy) speak(MAP_BUSY, { queue: true });
  mapData = null;
  const retry = setTimeout(() => {
    if (nav?.retry === retry && session?.phase === 'choose') loadMapAndStart();
  }, BUSY_AGAIN_MS);
  const seen = H.sightingOf(session), ways = nav.options;
  nav = { ...withWays(nav, !seen || ways.some((o) => o.thing === seen.thing) ? ways : [...ways, { ...seen, fit: true }]), loose: null, busy: true, retry };
  if (walking()) render();
}

async function loadMapAndStart() {
  const { round, pos: { lat, lon } } = nav, { startedAt } = session;
  const still = () => nav && nav.round === round && session && session.startedAt === startedAt && session.phase === 'choose';
  const show = () => { if (walking()) render(); };
  // The destination needs no map: it is there at once, and the map comes while you run.
  const way = session.trip && nextWay(nav.pos, session.trip);
  if (way || (session.waiting || []).length) { showWays(); show(); if (way && round === 1 && !nav.busy) sayWay(way.name, way.bearing); }
  let { covered, live, data, busy } = await map.around(lat, lon);
  if (!still()) return;
  if (busy || (!covered && nav.busy)) { waitForMap(); return; }
  // Out of town there may be little close by: look at all the map within reach.
  if (covered && live && candidates(nav.pos, data, { min: 60, max: AROUND_METERS }).length < FEW_PLACES) {
    // The rest of the map can be slow to come. Past this long, the walk starts with what there is.
    data = await Promise.race([map.around(lat, lon, MAX_RADIUS).then((r) => r.data), new Promise((go) => setTimeout(go, WIDE_WAIT_MS, data))]);
    if (!still()) return;
  }
  if (!covered) { if (nav.phase !== 'ready') nav = withNowhere(nav, 'nomap'); show(); return; }
  if (nav.busy) nav = { ...nav, busy: false, retry: null };
  mapData = data; mapIsLive = !!live; navCell = tileKey(lat, lon);
  session = P.forgetFar(session, nav.pos);
  if (nav.phase !== 'ready') nav = withOptions(nav, []);
  showWays(); lookedAt = -1; lookForMore(); show();
}
const sayWay = (name, bearing, about) => speak(`${name}, ${compassWord(bearing)}.`, { queue: true, ...(about ? { about } : {}) });

// The places waiting, kept up to date: always a few things to walk to (engine/79).
function keptNow() {
  const t = session.trip;
  return keepWaiting(session, story, { pos: nav.pos, data: mapData, roads: mapIsLive, places: t ? placesAhead(t) : [], next: !!(t && nextWay(nav.pos, t)) });
}
// What the player can walk to: the next place of the route, a Sighting, and the places waiting. The engine offers the same.
function showWays() {
  if (H.sightingOf(session) && !S.available(session, story).includes(session.sighting.thing)) session = H.clearSighting(session);
  session = keptNow();
  const seen = H.sightingOf(session), way = session.trip && nextWay(nav.pos, session.trip), waiting = [...(session.waiting || [])].sort((a, b) => a.no - b.no);
  session = S.setOffer(session, story, [...(seen ? [seen.thing] : []), ...waiting.map((w) => w.key)]);
  nav = withWays(nav, [...(way ? [{ ...way, no: session.routeNo }] : []), ...(seen ? [{ ...seen, fit: true }] : []), ...waiting.map(({ key, ...w }) => ({ ...w, thing: key, fit: true, waiting: true }))]);
  persist();
}

// At each new point of the path: once the distance has been walked, whatever has a place close by takes over the screen.
let lookedAt = -1;
function lookForMore() {
  if (nav.phase !== 'ready' || !mapData || screen !== 'choose') return;
  if (keptNow() !== session) { showWays(); render(); }
  const t = session.trip, meters = H.walkedMeters(session);
  if (!t || !nextWay(nav.pos, t)) pointSomewhere(); // also a loop with no way home yet
  if (meters === lookedAt || H.sightingOf(session) || !H.isDue(session, { speaking: isSpeaking() })) return;
  lookedAt = meters;
  const find = sightFinder(nav.pos, mapData, {
    course: steadyCourse(session, nav.pos, nav.headingFrom === 'gps' ? nav.heading : null), pace: settings.pace, taken: [...P.knownNear(session, nav.pos), ...(session.waiting || [])], roads: mapIsLive,
    ...(t ? { keep: (c) => placesAhead(t).every((p) => distanceMeters(c, p) > CLEAR_OF_DEST) } : {}),
  });
  const next = H.nextSighting(session, story, { find });
  if (!next) return;
  session = H.showSighting(session, story, next);
  watching = null; showWays();
  const seen = H.sightingOf(session);
  if (nav.seen) nav = { ...nav, seen: null };
  go('sighting');
  speak(`${sayWhere(seen)}. ${seen.text} ${sayChoice(seen, distanceMeters(nav.pos, seen.turn))}`, { queue: true, about: seen.thing });
}
// What the player does about it, read from how they walk.
function followSighting(fix) {
  const seen = H.sightingOf(session);
  if (!seen) return;
  const w = watchSighting(watching, fix, seen, { left: H.LEFT_METERS });
  watching = w.state;
  // It came up well before the corner, so at the corner the turn is said once more.
  if (!w.happened && !seen.chosen && seen.turn && !watching.said && !isSpeaking() && distanceMeters(fix, seen.turn) <= HERE_METERS) { watching.said = true; speak(sayChoice(seen), { queue: true, about: seen.thing }); }
  if (w.happened === 'toward') {
    if (w.late) session = P.noteAt(session, 'turned back', seen);
    session = G.setGoal(H.chooseSighting(session, story), story, [seen], { fresh: true });
    watching = null; showWays(); go('choose');
    const b = S.beatOf(story, seen.thing); readySoon(sayNow(session, story, b.story, b.scene)); // on the way there is time to fetch it
    const o = nav.options.find((x) => x.thing === seen.thing);
    speak(sayMilestone(o, o.dist), { queue: true, about: seen.thing });
  }
  if (w.happened === 'passed' || w.happened === 'left') {
    drop(seen.thing);
    if (seen.chosen) session = G.dropGoal(session, story, 'elsewhere');
    session = H.passSighting(session, story);
    watching = null; showWays();
    if (screen === 'sighting') go('choose'); else render();
  }
}
function pointSomewhere() {
  if (nav.loose && !aimIsOld(nav.loose, nav.pos)) return;
  const first = !nav.loose && session.round === 1;
  const loose = looseDirection(nav.pos, mapData, { going: nav.headingFrom === 'gps' ? nav.heading : null, roads: mapIsLive });
  const same = nav.loose && loose && loose.word === nav.loose.word;
  if (!loose && !nav.loose) return;
  nav = { ...nav, loose };
  if (loose && !same) speak(`${headWay(loose)}.${first ? ` ${beginLine(settings.pace)}` : ''}`, { queue: true });
  render();
}

function onFix(c) {
  const fix = { lat: c.latitude, lon: c.longitude, t: Date.now(), accuracy: c.accuracy, speed: c.speed, heading: c.heading };
  if (onRun() && session.phase !== 'ended') {
    const points = walkOf(session).path.at(-1);
    session = { ...session, walk: addReading(walkOf(session), fix, session.startedAt) };
    if (walkOf(session).path.at(-1) !== points) { const { lat, lon } = walkOf(session).path.at(-1); lastAt = { lat, lon }; persist(); } // each new point of the path, so the page behind the game can follow the walk
    keepTrip(fix);
  }
  if (onRun() && atScene() && scene) {
    const m = watchMove(scene.move, fix, SCENE_METERS);
    scene.move = m.move;
    if (m.moved) moveOn(true);
    return;
  }
  if (!walking()) return;
  const first = !nav.pos;
  const r = step(nav, fix, { pace: settings.pace, hush: hushed });
  nav = r.nav;
  // The simulated walker faces the way it walks, however slowly, and the phone's compass has no say.
  if (pretending && typeof c.heading === 'number') nav = { ...nav, heading: c.heading, headingFrom: 'gps' };
  if (nav.loose) nav = { ...nav, loose: aimNow(nav.loose, nav.pos) };
  if (first) { render(); loadMapAndStart(); return; }
  if (mapData) {
    const cell = tileKey(nav.pos.lat, nav.pos.lon);
    if (cell !== navCell) {
      navCell = cell;
      const startedAt = session.startedAt;
      map.around(nav.pos.lat, nav.pos.lon, mapIsLive ? AROUND_METERS : undefined).then((d) => {
        if (session?.startedAt !== startedAt || cell !== navCell) return;
        if (d.busy && nav && session.phase === 'choose') { waitForMap(); return; }
        if (!d.covered) return;
        mapData = d.data;
        showMap();
      });
    }
  }
  if (!r.arrived && nav.phase === 'ready') { lookAround(fix); followSighting(fix); if (!walking()) return; }
  if (r.arrived && r.arrived.thing === DEST) { arriveDest(); return; }
  if (!r.arrived) lookForMore();
  paintNav();
  for (const line of r.say) speak(line, { queue: true, about: r.about });
  if (r.arrived) arrive(r.arrived, r.level);
}

// The trip as you move, on whatever screen the walk is showing. At the next stop the next place takes its card and is said, and the walk
// goes on. It is not a place reached to the story: no scene, no entry in the log of the walk, no goal met. Nothing being told is cut off.
// Well away from the start of a loop, the way home is there to be offered.
function keepTrip(fix) {
  if (!session.trip || !(nav || atScene())) return; // nav: a walk is on, also under the menu or the settings
  const reached = reachedStop(fix, session.trip, fix.accuracy, session.done.length);
  const away = armedHome(fix, reached || session.trip, fix.accuracy);
  const trip = away || reached;
  if (!trip) return;
  session = { ...session, trip };
  const way = nextWay(fix, trip);
  if (nav && nav.phase === 'ready') {
    // The next place passes its number on.
    if (session.phase === 'choose') showWays();
    else nav = withWays(nav, [...(way ? [{ ...way, no: session.routeNo }] : []), ...nav.options.filter((o) => o.thing !== STOP && o.thing !== DEST)]);
    if (way) nav = { ...nav, loose: null };
  }
  persist();
  const [next] = placesAhead(trip);
  if (reached) speak(sayStop(trip.reached, trip.stops[trip.reached - 1].name, nameAhead(next), bearingDegrees(fix, next)), { queue: true, keep: true });
  else if (way && way.thing === DEST) sayWay(way.name, way.bearing);
  if (walking()) render();
}

// Nothing else is said while something new is on the screen, nor the last distance before a scene that will tell you itself.
const hushed = (o, meters) => screen === 'sighting' || !!o.waiting || (o.thing !== DEST && o.thing !== STOP && meters <= 50); // what waits is silent until you are there

// Coming back to a place whose scene you have had: more of it, if there is more.
function lookAround(fix) {
  if (screen !== 'choose') return;
  const toldHere = P.toldNear(session, fix);
  const w = watchPlaces(passing, fix, toldHere);
  passing = w.state;
  let redraw = false;
  const show = (seen) => { nav = { ...nav, seen }; redraw = true; };
  for (const { kind, option: { thing: key } } of w.events) {
    if (kind === 'back') { comingBack.add(key); continue; }
    drop(key); comingBack.delete(key);
    if (nav.seen && nav.seen.key === key) show(null);
  }
  for (const o of toldHere.filter((t) => comingBack.has(t.thing) && hasArrived(fix, t, fix.accuracy))) {
    comingBack.delete(o.thing);
    const more = P.tellMore(P.noteAt(session, 'returned', o), story, o.thing);
    session = more.session;
    if (more.text) { session = H.sawSomething(session); show({ key: o.thing, text: more.text }); speak(more.text, { first: true, about: o.thing }); }
    persist();
  }
  if (redraw) render();
}

function arrive(option, level) {
  session = S.finishEffort(S.chooseLead(session, option.thing, 'place'), story, level, { place: option.kind, where: option.name });
  session = reachPlace(P.arriveAt(session, option), story, option);
  session = G.resolveGoal(session, story, option);
  passing = null; watching = null; comingBack = new Set();
  tmp.place = { lat: option.lat, lon: option.lon };
  persist(); go('found');
  tellHere(session.last.text);
}

// Updates the numbers and arrows in place, so the screen is live without being redrawn.
let paintQueued = false;
function paintNav() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    if (!walking() || nav.phase !== 'ready') return;
    showMap();
    if (nav.loose) { setText('dist-loose', headWay(nav.loose)); const el = app.querySelector('[data-way="loose"] .dial'); if (el) turnDial(el, turnFor(nav.loose, nav.heading), northFor(nav.heading), { still: reducedMotion() }); }
    const seen = H.sightingOf(session);
    if (seen && seen.turn) setText('to-turn', formatDistance(distanceMeters(nav.pos, seen.turn)));
    nav.options.forEach((o, i) => {
      setText(`dist-${i}`, formatDistance(o.dist));
      if (o.thing === STOP) setText(`all-${i}`, formatDistance(metersInAll(o)));
      const el = app.querySelector(`[data-way="${i}"] .dial`);
      if (el) turnDial(el, turnFor(o, nav.heading), northFor(nav.heading), { still: reducedMotion() });
      const bar = document.getElementById(`length-${i}`);
      if (bar) bar.style.width = `${barLength(o.dist)}%`;
    });
  });
}

// The phone's compass. iPhone asks permission, and only from a tap.
function onOrient(e) {
  const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && typeof e.alpha === 'number' ? 360 - e.alpha : null;
  if (h == null || !nav || pretending) return;
  nav = withHeading(nav, h, 'compass');
  paintNav();
}
function startCompass() {
  if (compassOn || typeof window.DeviceOrientationEvent === 'undefined') return;
  const attach = () => { compassOn = true; window.addEventListener('deviceorientationabsolute', onOrient, true); window.addEventListener('deviceorientation', onOrient, true); };
  const ask = window.DeviceOrientationEvent.requestPermission;
  if (typeof ask === 'function') ask.call(window.DeviceOrientationEvent).then((r) => { if (r === 'granted') attach(); }).catch(() => {});
  else attach();
}

// npm run dev: the server says when it has built the game again. Unlike an update, this does not wait for a leg to be over.
function reloadWithFiles() {
  new EventSource('/live').addEventListener('built', () => { persist(); try { if (session && session.phase !== 'ended' && !['landing', 'home', 'stepLocation', 'stepRoute', 'stepPace', 'workoutSetup'].includes(screen)) sessionStorage.setItem(RESUME_FLAG, '1'); } catch { /* fine */ } location.reload(); });
}

async function boot() {
  try {
    const [written, { RiTa }] = await Promise.all([fetch('./story.json').then((r) => r.json()), import('../language/rita.js'), loadRecordings()]);
    useRita(RiTa);
    story = written;
  } catch (e) {
    app.innerHTML = `<p>The story could not be loaded. ${esc(e.message)}</p>`;
    return;
  }
  document.title = GAME_NAME;
  // The commit this build was made from, so it can be compared with the repository.
  fetch('./version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => { build = v.sha; dev = !!v.dev; if (screen === 'credits') render(); if (v.live) reloadWithFiles(); }).catch(() => {});
  if (testGame) usePretendKey();
  const g = loadGame();
  past = loadRoutes();
  // A simulated walk can run its clock fast. The game goes on from the time it had reached, also after the page is loaded again.
  if (g && g.ahead > 1000 && g.session) Date.now = () => wallNow() + g.ahead;
  if (g) {
    // Older saves also carry a practice mode and a stretch length, which are let go.
    if (g.settings) { const { source: _s, stretch: _t, ...kept } = g.settings; settings = { ...settings, ...kept }; }
    useUnits(settings.units);
    if (typeof g.muted === 'boolean') setMuted(g.muted);
    // A game saved by any earlier build carries on: S.upgradeSave fills new keys and lets go of what no longer exists.
    const up = g.session && g.session.phase !== 'ended' ? S.upgradeSave(g.session, story) : null;
    // A walk saved with a destination keeps it, and nothing else about it.
    if (up) { const trip = upgradeTrip(up.trip); const { trip: _old, ...rest } = up; saved = { ...g, session: trip ? { ...rest, trip } : rest }; }
    draft = { ...draft, ...readDraft(g.tripDraft) };
    lastAt = g.lastAt || walkEnd(g.session);
    if (g.settings) { pickNarrator(g.settings.narrator); pickReader(g.settings.reader); }
    if (typeof g.music === 'boolean') music.setOn(g.music);
    if (typeof g.sounds === 'boolean') sounds.setOn(g.sounds);
  }
  const params = new URLSearchParams(location.search);
  if (params.has('simulate') || (g && typeof g.simulated === 'boolean' ? g.simulated : testGame)) await simulate(true, saved && saved.session.walk ? (saved.session.walk.path || []).at(-1) || null : null);
  if (params.has('simulate')) { params.delete('simulate'); history.replaceState(null, '', `${location.pathname}?${params}`); }
  render();
  setTimeout(() => { music.ready(); sounds.ready(); }, 300); // once the start page is on the screen
  await updater.start();
  setInterval(() => updater.check(), 60000);
  setInterval(() => updater.tryReload(), 4000); // a waiting update lands on the menu, the settings or before a walk, never under somebody reading
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updater.check(); });
  // Back from an update reload: carry on at the screen you were on, without asking.
  let back = false;
  try { back = sessionStorage.getItem(RESUME_FLAG) === '1'; sessionStorage.removeItem(RESUME_FLAG); } catch { /* fine */ }
  // The page behind the game has a button back, which carries the walk on without asking.
  const asked = new URLSearchParams(location.search);
  if (asked.has('continue')) { back = true; asked.delete('continue'); history.replaceState(null, '', `${location.pathname}${asked.size ? `?${asked}` : ''}`); }
  if (back && saved) actions.resume();
}
boot();
// For the headless walks: where the walk stands.
window.__trip = () => ({ trip: session && session.trip, screen, loose: nav && nav.loose, sighting: session && H.sightingOf(session), walked: session && H.walkedMeters(session), due: session && H.sightAfter(session) - H.sinceLast(session), ways: nav && nav.phase === 'ready' ? nav.options.map((o) => ({ thing: o.thing, kind: o.kind, name: o.name, lat: o.lat, lon: o.lon, no: o.no, waiting: !!o.waiting })) : [] });
