// Wires the screens to the story engine. All the writing comes from story.json, built from 10-write-the-story.
import { screens, esc, aboutHtml } from './50-draw-the-screens.js';
import * as S from '../30-tell-the-story/30-play-the-session.js';
import { groupLevel } from '../30-tell-the-story/10-judge-the-group.js';
import { planTurns } from '../30-tell-the-story/10-judge-the-group.js';
import { spreadLines } from '../30-tell-the-story/60-time-the-narration.js';
import * as P from '../30-tell-the-story/32-keep-the-places.js';
import { addReading, walkOf } from '../30-tell-the-story/08-log-the-walk.js';
import { speak, drop, setMuted, isMuted, stop, isSpeaking, canSpeak } from './20-speak-aloud.js';
import { makeUpdater, isSafeMoment } from './80-update-itself.js';
import { watchSpeed, browserKind } from './30-feel-the-pace.js';
import { GAME_NAME } from './05-name-the-game.js';
import { saveGame, loadGame, forgetGame, usePretendKey } from './40-keep-the-session.js';
import { makeMap } from './70-load-the-map.js';
import { newNav, step, withOptions, withNowhere, withWhere, withHeading } from '../35-find-your-way/60-follow-the-walk.js';
import { whereAmI, tileKey } from '../35-find-your-way/20-read-the-tiles.js';
import { pickTargets, arrivalRadius, hasArrived } from '../35-find-your-way/30-pick-the-targets.js';
import { watchPlaces, isPassed } from '../35-find-your-way/65-pass-the-places.js';
import { newTelling, hear, newMove, watchMove, watchAway, OPENING_METERS, SCENE_METERS, SCENE_WAIT_SECONDS } from '../35-find-your-way/70-move-on.js';
import { sayOptions, sayFound } from '../35-find-your-way/50-say-it-short.js';
import { formatDistance } from '../35-find-your-way/10-measure-the-ground.js';
import { turnFor, timeLeftText } from './50-draw-the-screens.js';
import * as G from '../30-tell-the-story/80-keep-the-goals.js';
import { makeRoutes } from './75-route-the-trip.js';
import { buildNetwork, distanceField, streetMeters } from '../37-get-there-on-time/20-measure-the-streets.js';
import { nextTime, setupVerdict, loopVerdict, margin, FAR_METERS, WINDOW_SECONDS } from '../37-get-there-on-time/30-budget-the-time.js';
import { makeDom, moveBetween, movesBetween, kindFor } from './55-move-between-screens.js';
import { pickWays, DEST } from '../37-get-there-on-time/40-bend-the-route.js';
import { newTrip, upgradeTrip, startLeg, arriveAt, check, canRecover, tripPlan, tripPace, tripStop } from '../37-get-there-on-time/50-keep-the-trip.js';
import { tripLine, verdictLine, clockText } from '../37-get-there-on-time/60-say-the-time.js';
import { distanceMeters, bearingDegrees } from '../35-find-your-way/10-measure-the-ground.js';

const app = document.getElementById('app');
const about = document.querySelector('.about'); // the one info icon: put into each screen after it is drawn
const aboutBody = document.getElementById('about-body');
if (aboutBody) aboutBody.innerHTML = aboutHtml();
// ?pretend=1 is the test walk (45-look-behind-the-game): a pretend position, and a saved game of its own.
const pretending = new URLSearchParams(location.search).get('pretend') === '1';
let phone = {}; // what stands in for the browser when asking for location

let story;
let session = null;
let screen = 'landing';
let settings = { pace: 2.2, dumbbells: 2, setupPlayers: ['Player 1'] };
let gps = { status: 'idle', speed: null, at: 0, pos: null, coords: null };
let scene = null; // the opening or the scene on screen: how its telling is going, and how far you have walked on
let tmp = {};
let timer = null;
let stopGps = null;
let wake = null;
let saved = null;
let nav = null; // the walk, while you are choosing by walking
let mapData = null;
let navCell = null;
let passing = null; // which places you are running past, or have run past (35-find-your-way/65)
let unsaid = {}; // what was left to say about a place when you ran past it, for if you turn around
let comingBack = new Set(); // places already told that you have turned back toward
let compassOn = false;
const map = makeMap();
// Get there on time (37-get-there-on-time). draft: the setting before a walk. route: this round's street distances.
const routes = makeRoutes(map);
let draft = { query: '', results: [], dest: null, by: '', verdict: '', blocked: false, kind: null };
let route = null; // { region, local, fields: { thing: field }, direct, v, stop }

const onRun = () => !!(session && session.mode === 'run');
const walking = () => !!(onRun() && screen === 'choose' && nav);
const movesOnByItself = () => screen === 'opening' || screen === 'found'; // moves on by itself
const tripNowLine = () => {
  const t = session && session.trip;
  if (!t || !route || !walking()) return null;
  return tripLine({ name: t.dest.name, by: t.by, spare: (t.by - Date.now()) / 1000 - route.direct / route.v });
};
const arrivedLine = () => {
  const t = session && session.trip;
  if (!t || !t.arrivedAt) return null;
  const spare = Math.round((t.by - t.arrivedAt) / 60000);
  const n = Math.abs(spare);
  return `You got here at ${clockText(t.arrivedAt)}, ${n} minute${n === 1 ? '' : 's'} ${spare >= 0 ? 'early' : 'late'}.`;
};
const view = () => ({ trip: draft, tripLine: tripNowLine(), nav: walking() ? nav : null, canCompass: typeof window.DeviceOrientationEvent !== 'undefined', browser: browserKind(navigator.userAgent), story, session, settings, tmp, gps, saved, muted: isMuted(), tmp: { ...tmp, arrivedLine: arrivedLine() } });
// Updating: a newer build reloads the page between legs, and the session picks up where it was.
const RESUME_FLAG = pretending ? 'running-story-resume-pretend' : 'running-story-resume';
const updater = makeUpdater({
  fetchVersion: async () => (await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })).json(),
  safe: () => isSafeMoment({ screen, walkingFix: !!(nav && nav.pos), speaking: isSpeaking(), busy: !!timer }),
  save: () => { persist(); try { if (session && session.phase !== 'ended') sessionStorage.setItem(RESUME_FLAG, '1'); } catch { /* fine */ } },
  reload: () => location.reload(),
});
const persist = () => saveGame({ settings, muted: isMuted(), mode: session && session.mode, session, tripDraft: draft.dest || draft.by ? { dest: draft.dest, by: draft.by } : null });

// A phone closes its time picker when the time field is replaced, so while that field has focus the screen is not redrawn;
// it is drawn once, when the picker closes.
const pickingTime = () => { const a = document.activeElement; return !!(a && a.matches && a.matches('input[type="time"]') && app.contains(a)); };
let redrawAfterPicker = false;
// Meanwhile the two things the time changes are updated in place, so the verdict and Begin are right the moment a time is chosen.
function patchWhilePicking() {
  const v = document.getElementById('to-verdict'); if (v && screen === 'runSetup') v.textContent = draft.verdict || '';
  const b = app.querySelector('[data-act="beginRun"]'); if (b) b.disabled = gps.status !== 'granted' || !!draft.blocked;
}
function render() {
  if (pickingTime()) { redrawAfterPicker = true; patchWhilePicking(); return; }
  redrawAfterPicker = false;
  const aboutFocused = !!about && about.contains(document.activeElement);
  document.body.classList.toggle('dark', walking()); app.innerHTML = screens[screen](view());
  const slot = app.querySelector('[data-about]');
  if (slot && about) { slot.append(about); if (aboutFocused) about.querySelector('summary').focus({ preventScroll: true }); }
}
app.addEventListener('focusout', (ev) => { if (ev.target.matches && ev.target.matches('input[type="time"]')) setTimeout(() => { if (redrawAfterPicker && !pickingTime()) render(); }, 0); });
// Reaching a goal and moving on is a wipe, boxes, blinds or a slide. Anything asked for while one is under way is drawn at once.
const motion = makeDom(document, app);
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let moving = false, moves = 0;
const settle = () => { render(); window.scrollTo(0, 0); };
function go(name) {
  clearTimer(); tmp.addingPlayer = false;
  if (about && name !== screen) about.open = false;
  // There is nothing to walk to in lifting: the engine puts forward the beat it ranks first. No button picks.
  if (name === 'choose' && !onRun() && session && session.phase === 'choose' && session.offer && session.offer.length) {
    const key = session.offer[0];
    session = S.chooseLead(session, key, 'rank');
    const b = S.beatOf(story, key);
    setUpWorkoutEffort(); speak(`${tmp.effort.ex.name}. ${b.isScene ? b.glimpse : b.lead}`, { queue: true });
    persist(); name = 'effort';
  }
  const from = screen;
  screen = name;
  if (movesOnByItself()) watchScene();
  // Choosing by walking: a fresh walk each round, kept while you look at the menu and come back.
  const fresh = name === 'choose' && onRun() && (!nav || nav.round !== session.round);
  if (fresh) nav = { ...newNav(), round: session.round };
  if (onRun() && (name === 'choose' || movesOnByItself())) keepAwake(); // a sleeping screen stops the location readings
  // A phone standing still may send nothing more, so the walk starts from the last reading.
  if (fresh && gps.coords) onFix(gps.coords);
  if (moving || !movesBetween(from, name)) { settle(); return; }
  moving = true;
  moveBetween({ dom: motion, render: settle, kind: kindFor(moves++), reduced: reducedMotion(), wait: (ms) => new Promise((r) => setTimeout(r, ms)) }).catch(() => settle()).finally(() => { moving = false; });
}

// ---------- moving on without a button ----------
// The opening or a scene has come up (or come up again after the menu): the telling is timed from now.
function watchScene() {
  const same = scene && scene.screen === screen && scene.round === session.round && scene.startedAt === session.startedAt;
  const text = screen === 'opening' ? story.opening.opening : [G.listGoals(session, story).payoff, session.last.text, session.last.fragment && session.last.fragment.text, session.last.more].filter(Boolean).join(' ');
  const move = same ? scene.move : newMove(screen === 'found' && tmp.place ? { place: tmp.place, at: gps.pos } : { at: screen === 'opening' ? gps.pos : null });
  scene = { screen, round: session.round, startedAt: session.startedAt, telling: newTelling(text, Date.now()), move };
}
const STAY_METERS = 30;
function moveOn() {
  scene = null; tmp.place = null;
  if (screen === 'opening') { session = S.begin(session, story); persist(); go('choose'); return; }
  if (S.nothingLeft(session, story)) { endStory(); return; }
  session = S.nextRound(session, story); persist(); go('choose');
}
setInterval(() => {
  if (!movesOnByItself() || !scene) return;
  const now = Date.now();
  scene.telling = hear(scene.telling, { voice: !isMuted() && canSpeak(), speaking: isSpeaking(), now });
  const over = scene.telling.overAt;
  // Told to the end and still here: there may be more to see.
  const place = tmp.place || (session.places || []).find((x) => session.last && x.key === session.last.key); // none when lifting
  if (over != null && screen === 'found' && P.hasMore(session, story, session.last.key) && (!place || (gps.pos && distanceMeters(gps.pos, place) <= STAY_METERS))) {
    const more = P.tellMore(session, story, session.last.key, now);
    session = more.session; persist(); render();
    speak(more.text, { queue: true, about: session.last.key, whole: true });
    scene.telling = newTelling(more.text, now);
    return;
  }
  if (over != null && (screen === 'opening' || now - over >= SCENE_WAIT_SECONDS * 1000)) moveOn();
}, 250);
// The story ends: by "End the walk", at the destination, or with nothing left to tell.
function endStory() {
  session = S.finishStory(G.dropGoal(session, story), story);
  scene = null; persist(); go('ended'); speakEnding();
}

function clearTimer() { if (timer) clearInterval(timer); timer = null; if (wake) { try { wake.release(); } catch { /* ignore */ } wake = null; } }
async function keepAwake() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch { /* not allowed: fine */ } }
const nameOf = (key) => S.beatOf(story, key).storyName;
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
// Lifting: the beat's lines and the move's lines, taken in turn.
const weave = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);
const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

// What is told at a place is told whole, even to somebody who runs on. A sentence already being spoken finishes first.
const tellHere = (...texts) => speak(texts.filter(Boolean).join(' '), { quiet: true, about: session.last.key, whole: true });
const speakFound = () => tellHere(session.last.text, session.last.fragment && session.last.fragment.text);
// Queued, so nothing being told is cut off.
function speakEnding() { speak(session.ending.text, { queue: true }); for (const x of session.ending.settled || []) speak(x.text, { queue: true }); }

// ---------- effort: workout ----------
function setUpWorkoutEffort() {
  const ex = S.moveFor(story, session.current);
  const b = S.beatOf(story, session.current);
  tmp.reports = {};
  tmp.effort = { kind: 'workout', ex, turns: planTurns(session.players, settings.dumbbells), turn: 0, remaining: ex.seconds, started: false, between: false, last: 0, schedule: spreadLines(ex.seconds, weave(b.lines || [], ex.lines)), spoken: 0, text: '' };
}
function tickWorkout() {
  const e = tmp.effort;
  const now = performance.now();
  e.remaining -= Math.min(1, (now - e.last) / 1000);
  e.last = now;
  const elapsed = e.ex.seconds - e.remaining;
  while (e.spoken < e.schedule.length && elapsed >= e.schedule[e.spoken].at) { e.text = e.schedule[e.spoken].text; speak(e.text); setText('line', e.text); e.spoken++; }
  setText('clock', mmss(e.remaining));
  if (e.remaining <= 0) {
    clearTimer();
    if (e.turn + 1 < e.turns.length) {
      e.turn += 1; e.started = false; e.between = true; speak('Pass the weights.'); render();
    } else { speak('Time. Tell us how it went.'); go('report'); }
  }
}

function runTheClock() { tmp.effort.last = performance.now(); keepAwake(); timer = setInterval(tickWorkout, 250); }

// ---------- actions ----------
const actions = {
  enter() { go('home'); },
  home() {
    stop(); endGps(); nav = null;
    // Left in the middle: "Continue" picks up from here, not from how the page first loaded.
    if (session && session.phase !== 'ended') saved = { mode: session.mode, session };
    go('home');
  },
  menu() { if (screen === 'menu') return; tmp.menuBack = screen; tmp.setRunning = !!timer; go('menu'); },
  backFromMenu() { go(tmp.menuBack || 'home'); if (tmp.setRunning && screen === 'effort') runTheClock(); }, // a set waits while you look
  // The only place the phone's location is first asked for: a tap on "Use my location".
  useLocation() { startGps(); startCompass(); render(); },
  compass() { compassOn = false; startCompass(); },
  tryAgain() { startGps(); startCompass(); nav = { ...newNav(), round: session.round }; render(); },
  mute() { setMuted(!isMuted()); persist(); render(); },
  runSetup() { go('runSetup'); if (draft.dest || draft.by) tripVerdict(); },
  workoutSetup() { go('workoutSetup'); },
  resume() {
    session = S.carryOn(saved.session);
    if (session.mode === 'run') { startGps(); startCompass(); }
    const next = { opening: 'opening', choose: 'choose', found: 'found', ended: 'ended' }[session.phase];
    go(next);
  },
  beginRun() {
    session = S.startSession(story, { mode: 'run' });
    // Only a verdict worked out for this destination and time, and a time still within the window right now.
    const loop = !draft.dest || draft.kind === 'loop'; // a time alone, or a destination too close for it: out and back to where you stand
    const dest = draft.dest || (gps.pos ? { name: 'home', lat: gps.pos.lat, lon: gps.pos.lon } : null);
    const by = dest && !draft.blocked && ['ok', 'tight', 'late', 'loop'].includes(draft.kind) ? nextTime(draft.by, Date.now()) : null;
    if (by && by - Date.now() <= WINDOW_SECONDS * 1000) session = { ...session, trip: { ...newTrip({ dest, by, setting: settings.pace, now: Date.now(), loop }), direct: draft.kind === 'late' } };
    route = null; passing = null; unsaid = {}; comingBack = new Set();
    persist(); go('opening'); speak(story.opening.opening);
  },
  beginWorkout() {
    session = S.startSession(story, { mode: 'workout', players: settings.setupPlayers });
    persist(); go('opening'); speak(story.opening.opening);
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
    draft.verdict = 'Looking for it.'; render();
    const d = await routes.resolve(r, gps.pos);
    if (!d) { draft.verdict = gps.pos ? 'We could not find it.' : 'Waiting for your location.'; render(); return; }
    draft.dest = d; draft.results = []; draft.query = '';
    persist(); render(); tripVerdict();
  },
  clearDest() { verdictSeq++; draft = { ...draft, dest: null, verdict: '', blocked: false, kind: null, results: [], query: '' }; persist(); render(); },
  startEffort() {
    const e = tmp.effort;
    e.started = true; e.between = false; e.last = performance.now(); e.spoken = 0; e.text = '';
    e.remaining = e.ex.seconds;
    render(); runTheClock();
  },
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

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el && pickingTime()) document.activeElement.blur(); // a tap on a button means the picker is done: let the screen change
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el, ev);
});
app.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-set]');
  if (!el) return;
  const k = el.dataset.set;
  if (k === 'pace') settings.pace = Number(el.value);
  if (k === 'dumbbells') settings.dumbbells = Number(el.value);
  if (k === 'by') { draft.by = el.value; persist(); tripVerdict(); return; }
  persist();
});
// Typing a destination: up to five results, nearest first, without redrawing the field you are typing in.
let findTimer = null;
app.addEventListener('input', (ev) => {
  if (ev.target.id !== 'to-q') return;
  draft.query = ev.target.value;
  clearTimeout(findTimer);
  findTimer = setTimeout(async () => {
    const q = draft.query;
    const results = await routes.find(q, gps.pos);
    if (q !== draft.query) return;
    draft.results = results;
    const list = document.getElementById('to-list');
    if (list) list.innerHTML = results.map((r, i) => `<li><button class="link" data-act="pickDest" data-i="${i}">${esc(r.name)}</button></li>`).join('') || (q.trim().length >= 3 ? `<li>${results.failed ? 'The address service did not answer. Try the street name.' : 'Nothing by that name.'}</li>` : '');
  }, 400); // an address goes to a shared public service, so wait for a pause in typing
});
app.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'newname') {
    const b = app.querySelector('[data-act="addSetupPlayer"], [data-act="addPlayer"]');
    if (b) b.click();
  }
});

document.addEventListener('visibilitychange', () => { if (!document.hidden && (timer || walking() || (onRun() && movesOnByItself()))) keepAwake(); });

function startGps() {
  endGps();
  stopGps = watchSpeed((speed, at, coords) => {
    gps.speed = speed; gps.at = at;
    if (coords) { const first = !gps.pos; gps.coords = coords; gps.pos = { lat: coords.latitude, lon: coords.longitude }; if (first && screen === 'runSetup' && (draft.dest || draft.by)) tripVerdict(); onFix(coords); }
  }, (status) => {
    gps.status = status;
    if (walking() && nav.phase === 'finding' && !nav.pos && !['asking', 'granted'].includes(status)) { nav = withNowhere(nav, 'nogps'); }
    if (screen === 'runSetup' || walking()) render();
  }, phone);
}
function endGps() { if (stopGps) stopGps(); stopGps = null; gps = { status: 'idle', speed: null, at: 0, pos: null, coords: null }; }

// ---------- getting there on time ----------
// The setup's one line: how long direct, how much to spare, or why not.
let verdictSeq = 0;
async function tripVerdict() {
  const d = draft;
  const seq = ++verdictSeq; // a newer choice wins: an older verdict that finishes later is dropped
  const say = (verdict, blocked, kind = null) => { if (seq !== verdictSeq || d !== draft) return; d.verdict = verdict; d.blocked = blocked; d.kind = kind; if (screen === 'runSetup') render(); };
  d.blocked = true; d.kind = null;
  // A time and no destination is a loop back to where the run starts; the same planner, with the destination where you stand.
  if (!d.dest && !d.by) return say('', false);
  if (!gps.pos) return say('Waiting for your location.', true);
  const now = Date.now();
  const by = nextTime(d.by, now);
  if (!d.dest) { const v = loopVerdict({ now, by }); return say(verdictLine(v, by), ['window', 'short'].includes(v.kind), v.kind); }
  if (!by) return say('By when?', true);
  const straight = distanceMeters(gps.pos, d.dest);
  if (straight > FAR_METERS) return say('Too far to walk.', true, 'far');
  const region = await routes.toward(d.dest, gps.pos, 600);
  const direct = routes.meters(region, gps.pos);
  const v = setupVerdict({ now, by, direct, straight, setting: settings.pace });
  say(verdictLine(v, by), ['window', 'far', 'short'].includes(v.kind), v.kind);
}

const DWELL_SECONDS = 60;
const longestText = (keys) => Math.max(0, ...keys.map((k) => { const b = S.beatOf(story, k); return b.isScene ? b.scene.length : Math.max(...Object.values(b.levels).map((t) => String(t).length)); }));
const textOfLength = (n) => 'w '.repeat(Math.round(n / 6)); // about six letters a word, for timing the stop
const live = (o, pos) => ({ ...o, dist: distanceMeters(pos, o), bearing: bearingDegrees(pos, o) });

// The ways for this round when there is a destination: street distances from here, to the destination and from each way.
async function tripWays(data, next, round, { held, avoid }) {
  const s0 = session, n0 = nav;
  let t = session.trip;
  const now = Date.now();
  const here = nav.pos;
  const left = (t.by - now) / 1000;
  const v0 = tripPace(t);
  const pad = Math.min(4000, Math.max(500, (left * v0 - distanceMeters(here, t.dest)) / 2));
  const region = await routes.toward(t.dest, here, pad);
  // the player moved on while the tiles loaded (readings replace nav and session; the round, rerolls and start do not)
  if (!session || session.startedAt !== s0.startedAt || session.round !== s0.round || !nav || nav.round !== n0.round || nav.rerolls !== n0.rerolls || screen !== 'choose') return null;
  const local = buildNetwork(data);
  const hereField = distanceField(local, here);
  const toHere = (c) => streetMeters(local, hereField, c);
  const toDest = (c) => routes.meters(region, c);
  const direct = toDest(here);
  const stop = tripStop(t, textOfLength(longestText([...held.map((x) => x.thing), ...next.map((x) => x.id)])));
  const p = tripPlan(t, { now, direct, stop });
  if (t.direct && canRecover(t, p)) t = { ...t, direct: false, lateBy: null, lateSince: null, said: null };
  const plan = { ...p, slack: t.direct ? 0 : p.slack, dest: t.dest, toHere, toDest };
  const options = pickWays(here, data, next, { round, plan, held, avoid }).map((o) => ({ ...o, toDest: o.thing === DEST ? 0 : toDest(o) }));
  const fields = Object.fromEntries(options.filter((o) => o.thing !== DEST).map((o) => [o.thing, distanceField(local, o)]));
  t = startLeg(t, { now, slack: plan.slack, meters: Object.fromEntries(options.map((o) => [o.thing, o.thing === DEST ? direct : toHere(o)])) });
  session = { ...session, trip: t };
  route = { region, local, hereField, fields, direct, v: p.v, stop };
  return options;
}

// Each reading on a walk with a destination: take away ways that no longer fit, go straight there when behind.
function tripReading() {
  const t = session.trip;
  if (!t || !route || nav.phase !== 'ready') return;
  const pos = nav.pos;
  const direct = routes.meters(route.region, pos);
  const toWay = (w) => (w.thing === DEST ? direct : route.fields[w.thing] ? streetMeters(route.local, route.fields[w.thing], pos) : distanceMeters(pos, w) * Math.SQRT2);
  const r = check(t, { now: Date.now(), ways: nav.options, direct, toWay, stop: route.stop });
  session = { ...session, trip: r.trip };
  route = { ...route, direct, v: r.v };
  const changed = r.ways.length !== nav.options.length || r.ways.some((w, i) => w.thing !== nav.options[i].thing);
  if (changed) { nav = { ...nav, options: r.ways.map((w) => live(w, pos)) }; render(); }
  if (r.say.length) { persist(); for (const line of r.say) speak(line, { queue: true }); }
}

// Reached the destination: the story ends there, the way "End the walk" ends it.
function arriveDest() {
  const now = Date.now();
  session = { ...session, trip: { ...session.trip, arrivedAt: now, leg: null } };
  stop();
  endStory();
}

// ---------- choosing by walking ----------
// What waits at the places you are shown: the storylets the engine offers beside those already waiting near you, with the kinds of place
// each happens at.
const nextBeats = (held) => S.offerFor(session, story, Date.now(), { skip: held.map((h) => h.thing) }).map((key) => ({ id: key, livesAt: S.beatOf(story, key).livesAt || [] }));

async function loadMapAndPick() {
  const round = nav.round;
  const rerolls = nav.rerolls;
  const { lat, lon } = nav.pos;
  const { covered, data } = await map.around(lat, lon);
  if (!nav || nav.round !== round || screen !== 'choose') return;
  mapData = data; navCell = tileKey(lat, lon);
  if (!covered) nav = withNowhere(nav, 'outside');
  else {
    // A storylet you only ran past is still at its place while you could turn around; a place already told is left out while there are others.
    session = P.forgetFar(session, nav.pos);
    const held = P.waitingNear(session, story, nav.pos);
    const avoid = P.toldNear(session, nav.pos).map((x) => x.name);
    const next = nextBeats(held);
    const options = session.trip ? await tripWays(data, next, session.round + nav.rerolls, { held, avoid }) : pickTargets(nav.pos, data, next, { round: session.round + nav.rerolls, held, avoid });
    if (!options || !nav || nav.round !== round || nav.rerolls !== rerolls || screen !== 'choose') return;
    if (!options.length) nav = withNowhere(nav, 'empty');
    else {
      nav = withOptions(nav, options);
      const places = nav.options.filter((o) => o.thing !== DEST);
      session = S.setOffer(session, story, places.map((o) => o.thing));
      const t = session.trip;
      // Never toward a place you have just run past.
      session = G.setGoal(session, story, places.filter((o) => !o.passed), { pace: settings.pace, ...(t ? { latest: t.by - margin((t.by - Date.now()) / 1000) * 1000 } : {}) });
      persist();
      const goal = G.currentGoal(session, story);
      if (goal && goal.id !== tmp.goalSaid) speak(goal.line, { queue: true }); // new ways can keep the same goal: it is not said twice
      tmp.goalSaid = goal ? goal.id : null;
      const promises = G.listGoals(session, story).promises;
      const promiseOf = (o) => (o.thing === DEST ? '' : promises[o.thing] || S.beatOf(story, o.thing).promise);
      // Each is about its own place, so running past one stops what is left about that one only. What you have just run past is not said again.
      const toSay = nav.options.filter((o) => !o.passed);
      if (toSay.some(promiseOf)) for (const o of toSay) speak(promiseOf(o) && `${promiseOf(o)}. ${o.name}.`.replace(/([.!?])\./, '$1'), { queue: true, about: o.thing });
      else speak(sayOptions(toSay), { queue: true });
    }
  }
  if (nav.pos) nav = withWhere(nav, whereAmI(nav.pos, data));
  render();
}

// New ways from where you are: you walked away from all of them, or there was nothing here.
function reroll() {
  for (const o of nav.options) drop(o.thing);
  session = G.setGoal(session, story, [], { fresh: true });
  nav = { ...nav, rerolls: nav.rerolls + 1, phase: 'finding', away: null, seen: null };
  render(); loadMapAndPick();
}

function onFix(c) {
  const fix = { lat: c.latitude, lon: c.longitude, t: Date.now(), accuracy: c.accuracy, speed: c.speed, heading: c.heading };
  if (onRun() && session.phase !== 'ended') session = { ...session, walk: addReading(walkOf(session), fix, session.startedAt) };
  if (onRun() && movesOnByItself() && scene) {
    const m = watchMove(scene.move, fix, screen === 'opening' ? OPENING_METERS : SCENE_METERS);
    scene.move = m.move;
    if (m.moved) moveOn();
    return;
  }
  if (!walking()) return;
  const first = !nav.pos;
  const r = step(nav, fix, { pace: settings.pace, hush: hushed });
  nav = r.nav;
  if (first) { loadMapAndPick(); return; }
  if (mapData) {
    nav = withWhere(nav, whereAmI(nav.pos, mapData));
    const cell = tileKey(nav.pos.lat, nav.pos.lon);
    if (cell !== navCell) { navCell = cell; map.around(nav.pos.lat, nav.pos.lon).then((d) => { mapData = d.data; }); }
  }
  if (!r.arrived && nav.phase === 'ready') lookAround(fix);
  if (r.arrived && r.arrived.thing === DEST) { arriveDest(); return; }
  // At the destination when it is not one of the ways: a minute there (not just passing through) ends the walk too.
  if (session.trip && !r.arrived) {
    // A loop starts and passes at its destination: it ends there only once the spare time is spent (the way home is the only way).
    const spent = !session.trip.loop || session.trip.direct || (nav.options && nav.options.length > 0 && nav.options.every((o) => o.thing === DEST));
    const there = spent && distanceMeters(nav.pos, session.trip.dest) <= arrivalRadius(c.accuracy);
    tmp.atDestSince = there ? tmp.atDestSince ?? Date.now() : null;
    if (there && Date.now() - tmp.atDestSince >= DWELL_SECONDS * 1000) { tmp.atDestSince = null; arriveDest(); return; }
  }
  if (!r.arrived) tripReading();
  // With a destination the trip planner decides the ways.
  if (!r.arrived && !session.trip && nav.phase === 'ready') {
    const w = watchAway(nav.away, fix, nav.options);
    nav = { ...nav, away: w.away };
    if (w.turnedAway) { reroll(); return; }
  }
  if (nav.phase === 'nowhere' && nav.why === 'empty') {
    tmp.emptyAt ||= nav.pos;
    if (distanceMeters(nav.pos, tmp.emptyAt) >= 60) { tmp.emptyAt = null; reroll(); return; }
  }
  paintNav();
  for (const line of r.say) speak(line, { queue: true, about: r.about });
  if (r.arrived) arrive(r.arrived, r.level);
}

// The distance to a place you have run past is not said, nor the last one before a scene that will tell you itself.
const hushed = (o, meters) => isPassed(passing, o.thing) || (o.thing !== DEST && meters <= 50 && !!S.beatOf(story, o.thing).isScene);

// Running past a place, and turning back for it.
function lookAround(fix) {
  const was = session;
  const toldHere = P.toldNear(session, fix).filter((t) => !nav.options.some((o) => o.thing === t.thing));
  const isTold = (o) => toldHere.some((t) => t.thing === o.thing);
  const w = watchPlaces(passing, fix, [...nav.options.filter((o) => o.thing !== DEST), ...toldHere]);
  passing = w.state;
  let redraw = false;
  const show = (seen) => { nav = { ...nav, seen }; redraw = true; };
  for (const { kind, option } of w.events) {
    const key = option.thing;
    if (kind === 'passed') {
      const left = drop(key);
      if (left) unsaid[key] = left;
      if (nav.seen && nav.seen.key === key) show(null);
      comingBack.delete(key);
      if (!isTold(option)) session = P.noteAt(session, 'passed', option);
    } else if (isTold(option)) {
      if (kind === 'back') comingBack.add(key);
    } else if (kind === 'glimpse') {
      const g = P.glimpseAt(session, story, option);
      session = g.session;
      if (g.text) { show({ key, text: g.text }); speak(g.text, { first: true, about: key }); }
    } else if (kind === 'back') {
      session = P.noteAt(session, 'turned back', option);
      const { glimpse } = S.beatOf(story, key);
      if (glimpse) show({ key, text: glimpse });
      if (unsaid[key]) speak(unsaid[key], { first: true, about: key });
      delete unsaid[key];
    }
  }
  // Back at a place whose scene you have had: more of it, if there is more.
  for (const o of toldHere.filter((t) => comingBack.has(t.thing) && hasArrived(fix, t, fix.accuracy))) {
    comingBack.delete(o.thing);
    session = P.noteAt(session, 'returned', o);
    const more = P.tellMore(session, story, o.thing);
    session = more.session;
    if (more.text) { show({ key: o.thing, text: more.text }); speak(more.text, { first: true, about: o.thing }); }
  }
  if (redraw) render();
  if (session !== was) persist();
}

function arrive(option, level) {
  const name = nameOf(option.thing);
  const before = (session.told || []).length;
  session = S.finishEffort(S.chooseLead(session, option.thing, 'place'), story, level, { place: option.kind, where: option.name });
  session = P.arriveAt(session, option);
  session = G.resolveGoal(session, story, option);
  passing = null; unsaid = {}; comingBack = new Set(); tmp.goalSaid = null;
  if (session.trip) session = { ...session, trip: arriveAt(session.trip, { now: Date.now(), thing: option.thing, meters: route ? streetMeters(route.local, route.hereField, nav.pos) : null }) };
  tmp.place = { lat: option.lat, lon: option.lon };
  // The goal's own words here are told first, so they come first in the script.
  const payoff = G.listGoals(session, story).payoff;
  if (payoff) { const t = P.noteTold(session, story, 'payoff', option, payoff).told; session = { ...session, told: [...t.slice(0, before), t.at(-1), ...t.slice(before, -1)] }; }
  persist(); go('found');
  tellHere(payoff, S.beatOf(story, option.thing).isScene ? session.last.text : sayFound(name, session.last.text), session.last.fragment && session.last.fragment.text);
}

// Updates the numbers and arrows in place, so the screen is live without being redrawn.
let paintQueued = false;
function paintNav() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    if (!walking() || nav.phase !== 'ready') return;
    setText('where', nav.where && nav.where.label ? nav.where.label : 'Off the named streets');
    nav.options.forEach((o, i) => {
      setText(`dist-${i}`, formatDistance(o.dist));
      const el = app.querySelector(`[data-way="${i}"] .arrow`);
      if (el) el.style.setProperty('--turn', `${turnFor(o, nav.heading).toFixed(0)}deg`);
    });
    setText('north-up', nav.headingFrom ? '' : 'Arrows point north until you start walking.');
    const line = tripNowLine();
    if (line) setText('trip', line);
  });
}

// The phone's compass. iPhone asks permission, and only from a tap.
function onOrient(e) {
  const h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && typeof e.alpha === 'number' ? 360 - e.alpha : null;
  if (h == null || !nav) return;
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

// A save from an older build of the story is dropped if it names beats that no longer exist.

async function boot() {
  try {
    story = await (await fetch('./story.json')).json();
  } catch (e) {
    app.innerHTML = `<p>The story could not be loaded. ${esc(e.message)}</p>`;
    return;
  }
  document.title = GAME_NAME;
  // The commit this build was made from, so it can be compared with the repository.
  fetch('./version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => { if (aboutBody) aboutBody.innerHTML = aboutHtml(v.sha); }).catch(() => {});
  if (pretending) {
    usePretendKey();
    const { startPretend } = await import('../45-look-behind-the-game/20-show-the-strip.js');
    phone = startPretend(() => (nav ? nav.options : []));
  }
  const g = loadGame();
  if (g) {
    // Older saves also carry a practice mode and a stretch length, which are let go.
    if (g.settings) { const { source: _s, stretch: _t, ...kept } = g.settings; settings = { ...settings, ...kept }; }
    if (typeof g.muted === 'boolean') setMuted(g.muted);
    // A game saved by any earlier build carries on: S.upgradeSave fills new keys and lets go of what no longer exists.
    const up = g.session && g.session.phase !== 'ended' ? S.upgradeSave(g.session, story) : null;
    // A walk saved with a destination keeps it, unless it is long past its time. Saves from before have none.
    if (up) { const trip = upgradeTrip(up.trip, Date.now()); const { trip: _old, ...rest } = up; saved = { ...g, session: trip ? { ...rest, trip } : rest }; }
    if (g.tripDraft && typeof g.tripDraft === 'object') draft = { ...draft, dest: g.tripDraft.dest || null, by: typeof g.tripDraft.by === 'string' ? g.tripDraft.by : '', blocked: !!g.tripDraft.dest, kind: null, verdict: '' };
  }
  render();
  await updater.start();
  setInterval(() => updater.check(), 60000);
  setInterval(() => updater.tryReload(), 4000); // a waiting update lands as soon as a leg is over and the voice has finished
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updater.check(); });
  // Back from an update reload: carry on at the screen you were on, without asking.
  let back = false;
  try { back = sessionStorage.getItem(RESUME_FLAG) === '1'; sessionStorage.removeItem(RESUME_FLAG); } catch { /* fine */ }
  if (back && saved) actions.resume();
}
boot();
// The countdown on a timed walk.
setInterval(() => { if (walking() && G.secondsLeft(session) != null) setText('goal-time', timeLeftText(G.secondsLeft(session))); }, 1000);
// The minutes to spare, on a walk with a destination.
setInterval(() => { const line = tripNowLine(); if (line) setText('trip', line); }, 1000);
// For the headless walks: what this walk measured, and how long the street distances took to work out.
window.__trip = () => ({ trip: session && session.trip, route: route && { direct: route.direct, v: route.v, stop: route.stop }, timing: routes.timing, screen, ways: nav && nav.phase === 'ready' ? nav.options.map((o) => ({ thing: o.thing, kind: o.kind, name: o.name, lat: o.lat, lon: o.lon })) : [] });
