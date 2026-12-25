// Wires the screens to the story engine. All the writing comes from story.json, built from 10-write-the-story.
import { screens, esc, heldText, aboutHtml } from './50-draw-the-screens.js';
import * as S from '../30-tell-the-story/30-play-the-session.js';
import { groupLevel } from '../30-tell-the-story/10-judge-the-group.js';
import { makeHold } from '../30-tell-the-story/20-judge-the-hold.js';
import { planTurns } from '../30-tell-the-story/10-judge-the-group.js';
import { spreadLines } from '../30-tell-the-story/60-time-the-narration.js';
import { recap } from '../30-tell-the-story/40-recap-the-story.js';
import { speak, setMuted, isMuted, stop, isSpeaking } from './20-speak-aloud.js';
import { makeUpdater, isSafeMoment } from './80-update-itself.js';
import { inBand, watchSpeed, browserKind } from './30-feel-the-pace.js';
import { GAME_NAME } from './05-name-the-game.js';
import { saveGame, loadGame, forgetGame } from './40-keep-the-session.js';
import { makeMap } from './70-load-the-map.js';
import { newNav, step, withOptions, withNowhere, withWhere, withHeading } from '../35-find-your-way/60-follow-the-walk.js';
import { whereAmI, tileKey } from '../35-find-your-way/20-read-the-tiles.js';
import { pickTargets, arrivalRadius } from '../35-find-your-way/30-pick-the-targets.js';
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
const aboutBody = document.getElementById('about-body');
if (aboutBody) aboutBody.innerHTML = aboutHtml();
const STRETCHES = [20, 30, 60, 90, 120, 180];
const urlStretch = Number(new URLSearchParams(location.search).get('stretch')) || null;

let story;
let session = null;
let screen = 'landing';
let settings = { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] };
let gps = { status: 'idle', speed: null, at: 0, pos: null };
let tmp = {};
let timer = null;
let stopGps = null;
let wake = null;
let saved = null;
let nav = null; // the walk, while you are choosing by walking
let mapData = null;
let navCell = null;
let compassOn = false;
const map = makeMap();
// Get there on time (37-get-there-on-time). draft: the setting before a walk. route: this round's street distances.
const routes = makeRoutes(map);
let draft = { query: '', results: [], dest: null, by: '', verdict: '', blocked: false, kind: null };
let route = null; // { region, local, fields: { thing: field }, direct, v, stop }

const stretchOptions = () => (urlStretch && !STRETCHES.includes(urlStretch) ? [urlStretch, ...STRETCHES] : STRETCHES);
const walking = () => !!(session && session.mode === 'run' && settings.source === 'gps' && screen === 'choose' && nav);
const tripNowLine = () => {
  const t = session && session.trip;
  if (!t || !route || !walking()) return null;
  return tripLine({ name: t.dest.name, by: t.by, spare: (t.by - Date.now()) / 1000 - route.direct / route.v });
};
const arrivedLine = () => {
  const t = session && session.trip;
  if (!t || !t.arrivedAt) return null;
  const spare = Math.round((t.by - t.arrivedAt) / 60000);
  return `Here ${clockText(t.arrivedAt)}. ${spare >= 0 ? `${spare} min to spare` : `${-spare} min late`}.`;
};
const view = () => ({ trip: draft, tripLine: tripNowLine(), nav: walking() ? nav : null, canCompass: typeof window.DeviceOrientationEvent !== 'undefined', browser: browserKind(navigator.userAgent), story, session, settings, tmp, gps, saved, muted: isMuted(), stretchOptions: stretchOptions(), tmp: { ...tmp, arrivedLine: arrivedLine() } });
// Updating: a newer build reloads the page between legs, and the session picks up where it was.
const RESUME_FLAG = 'running-story-resume';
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
  const b = app.querySelector('[data-act="beginRun"]'); if (b) b.disabled = settings.source === 'gps' && (gps.status !== 'granted' || !!draft.blocked);
}
function render() {
  if (pickingTime()) { redrawAfterPicker = true; patchWhilePicking(); return; }
  redrawAfterPicker = false;
  document.body.classList.toggle('dark', walking()); app.innerHTML = screens[screen](view());
}
app.addEventListener('focusout', (ev) => { if (ev.target.matches && ev.target.matches('input[type="time"]')) setTimeout(() => { if (redrawAfterPicker && !pickingTime()) render(); }, 0); });
// Reaching a goal and moving on is a wipe, boxes, blinds or a slide. Anything asked for while one is under way is drawn at once.
const motion = makeDom(document, app);
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let moving = false, moves = 0;
const settle = () => { render(); window.scrollTo(0, 0); };
function go(name) {
  clearTimer(); tmp.addingPlayer = false;
  // Nobody walks in practice or lifting, so there is nothing to go to: the engine puts forward the beat it ranks first. No button picks.
  if (name === 'choose' && session && session.phase === 'choose' && session.offer && session.offer.length && !(session.mode === 'run' && settings.source === 'gps')) {
    const key = session.offer[0];
    session = S.chooseLead(session, key, 'rank');
    if (session.mode === 'run') { setUpRunEffort(); speak(S.beatOf(story, key).lead); }
    else { setUpWorkoutEffort(); speak(`${tmp.effort.ex.name}. ${S.beatOf(story, key).lead}`); }
    persist(); name = 'effort';
  }
  const from = screen;
  screen = name;
  // Choosing by walking: a fresh walk each round, kept while you look at What I have or the recap and come back.
  if (name === 'choose' && session && session.mode === 'run' && settings.source === 'gps' && (!nav || nav.round !== session.round)) nav = { ...newNav(), round: session.round };
  if (name === 'choose' && nav && session && session.mode === 'run' && settings.source === 'gps') keepAwake(); // a sleeping screen stops the location readings
  if (moving || !movesBetween(from, name)) { settle(); return; }
  moving = true;
  moveBetween({ dom: motion, render: settle, kind: kindFor(moves++), reduced: reducedMotion(), wait: (ms) => new Promise((r) => setTimeout(r, ms)) }).catch(() => settle()).finally(() => { moving = false; });
}
function clearTimer() { if (timer) clearInterval(timer); timer = null; if (wake) { try { wake.release(); } catch { /* ignore */ } wake = null; } }
async function keepAwake() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch { /* not allowed: fine */ } }
const nameOf = (key) => S.beatOf(story, key).storyName;
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
// Lifting: the beat's lines and the move's lines, taken in turn.
const weave = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);
const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function speakFound() { speak(session.last.text); if (session.last.fragment) speak(session.last.fragment.text, { queue: true }); }
function speakEnding() { speak(session.ending.text); for (const x of session.ending.settled || []) speak(x.text, { queue: true }); }

// ---------- effort: run ----------
function setUpRunEffort() {
  const b = S.beatOf(story, session.current);
  tmp.effort = { kind: 'run', stretch: settings.stretch, target: settings.pace, hold: makeHold(settings.stretch), easing: false, started: false, inBand: false, last: 0, schedule: spreadLines(settings.stretch, b.lines), spoken: 0, text: '' };
}
function tickRun() {
  const e = tmp.effort;
  const now = performance.now();
  const dt = Math.min(1, (now - e.last) / 1000); // time while the page was hidden does not count
  e.last = now;
  const ok = settings.source === 'gps' ? inBand(gps.speed, e.target, (Date.now() - gps.at) / 1000) : !e.easing;
  e.inBand = ok;
  e.hold = e.hold.tick(dt, ok);
  while (e.spoken < e.schedule.length && e.hold.elapsed >= e.schedule[e.spoken].at) { e.text = e.schedule[e.spoken].text; speak(e.text); setText('line', e.text); e.spoken++; }
  setText('clock', mmss(e.stretch - e.hold.elapsed));
  setText('held', heldText(e));
  if (settings.source === 'gps') setText('speed', gps.speed == null ? 'Waiting for a speed reading.' : `Speed now: ${gps.speed.toFixed(1)} m/s`);
  if (e.hold.done) finishRun();
}
function finishRun() {
  const e = tmp.effort;
  clearTimer();
  tmp.note = `${Math.round(e.hold.held)} of ${e.stretch} seconds held`;
  session = S.finishEffort(session, story, e.hold.level);
  persist();
  go('found');
  speakFound();
}

// ---------- effort: workout ----------
function setUpWorkoutEffort() {
  const ex = S.moveFor(story, session.current);
  const b = S.beatOf(story, session.current);
  tmp.reports = {};
  tmp.effort = { kind: 'workout', ex, turns: planTurns(session.players, settings.dumbbells), turn: 0, remaining: ex.seconds, started: false, between: false, last: 0, schedule: spreadLines(ex.seconds, weave(b.lines, ex.lines)), spoken: 0, text: '' };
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

// ---------- actions ----------
const actions = {
  enter() { go('home'); },
  home() { stop(); endGps(); nav = null; go('home'); },
  have() { if (screen === 'have') return; tmp.haveBack = screen; go('have'); },
  backFromHave() { go(tmp.haveBack || 'home'); },
  // The only place the phone's location is first asked for: a tap on "Use my location".
  useLocation() { startGps(); startCompass(); render(); },
  compass() { compassOn = false; startCompass(); },
  newPlaces() { if (!nav) return; if (session) session = G.setGoal(session, story, [], { fresh: true }); nav = { ...nav, rerolls: nav.rerolls + 1, phase: nav.pos ? 'finding' : nav.phase }; render(); if (nav.pos) loadMapAndPick(); },
  usePractice() { settings.source = 'practice'; endGps(); nav = null; persist(); if (screen === 'choose') go('choose'); else render(); }, // mid-walk, the first beat comes up: nothing is picked
  mute() { setMuted(!isMuted()); persist(); render(); },
  runSetup() { go('runSetup'); if (draft.dest || draft.by) tripVerdict(); },
  workoutSetup() { go('workoutSetup'); },
  resume() {
    session = saved.session;
    if (session.mode === 'run' && settings.source === 'gps') { startGps(); startCompass(); }
    if (session.phase === 'effort') session = S.chooseAgain(session);
    const next = { opening: 'opening', choose: 'choose', found: 'found', ended: 'ended' }[session.phase];
    go(next);
  },
  beginRun() {
    session = S.startSession(story, { mode: 'run' });
    // Only a verdict worked out for this destination and time, and a time still within the window right now.
    const loop = !draft.dest || draft.kind === 'loop'; // a time alone, or a destination too close for it: out and back to where you stand
    const dest = draft.dest || (gps.pos ? { name: 'home', lat: gps.pos.lat, lon: gps.pos.lon } : null);
    const by = dest && settings.source === 'gps' && !draft.blocked && ['ok', 'tight', 'late', 'loop'].includes(draft.kind) ? nextTime(draft.by, Date.now()) : null;
    if (by && by - Date.now() <= WINDOW_SECONDS * 1000) session = { ...session, trip: { ...newTrip({ dest, by, setting: settings.pace, now: Date.now(), loop }), direct: draft.kind === 'late' } };
    route = null;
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
  begin() { session = S.begin(session, story); persist(); go('choose'); },
  async pickDest(el) {
    const r = draft.results[Number(el.dataset.i)];
    if (!r) return;
    draft.verdict = 'Finding it.'; render();
    const d = await routes.resolve(r, gps.pos);
    if (!d) { draft.verdict = gps.pos ? 'Not found.' : 'Waiting for your location.'; render(); return; }
    draft.dest = d; draft.results = []; draft.query = '';
    persist(); render(); tripVerdict();
  },
  clearDest() { verdictSeq++; draft = { ...draft, dest: null, verdict: '', blocked: false, kind: null, results: [], query: '' }; persist(); render(); },
  startEffort() {
    const e = tmp.effort;
    e.started = true; e.between = false; e.last = performance.now(); e.spoken = 0; e.text = '';
    if (e.kind === 'workout') e.remaining = e.ex.seconds;
    render();
    keepAwake();
    timer = setInterval(e.kind === 'run' ? tickRun : tickWorkout, 250);
  },
  easing(el) { const e = tmp.effort; e.easing = !e.easing; el.setAttribute('aria-pressed', String(e.easing)); },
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
    const count = (l) => levels.filter((x) => x === l).length;
    tmp.note = `${count('success')} success, ${count('slip')} slip, ${count('fail')} fail`;
    session = S.finishEffort(session, story, level);
    persist(); go('found'); speakFound();
  },
  next() { session = S.nextRound(session, story); tmp.note = ''; persist(); go('choose'); },
  finish() { stop(); session = S.finishStory(G.dropGoal(session, story), story); persist(); go('ended'); speakEnding(); },
  again() { stop(); endGps(); nav = null; forgetGame(); session = null; saved = null; persist(); go('home'); },
  recap() { if (screen === 'recap') return; tmp.recapBack = screen; go('recap'); speak(recap(session || { done: [] }, story).spoken); },
  speakRecap() { speak(recap(session || { done: [] }, story).spoken); },
  backFromRecap() { stop(); go(tmp.recapBack || 'home'); },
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
  if (k === 'stretch') settings.stretch = Number(el.value);
  if (k === 'dumbbells') settings.dumbbells = Number(el.value);
  if (k === 'source') { settings.source = el.value; endGps(); }
  if (k === 'by') { draft.by = el.value; persist(); tripVerdict(); return; }
  persist(); if (k === 'source') render();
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

document.addEventListener('visibilitychange', () => { if (!document.hidden && (timer || walking())) keepAwake(); });

function startGps() {
  endGps();
  stopGps = watchSpeed((speed, at, coords) => {
    gps.speed = speed; gps.at = at;
    if (coords) { const first = !gps.pos; gps.pos = { lat: coords.latitude, lon: coords.longitude }; if (first && screen === 'runSetup' && (draft.dest || draft.by)) tripVerdict(); onFix(coords); }
  }, (status) => {
    gps.status = status;
    if (walking() && nav.phase === 'finding' && !nav.pos && !['asking', 'granted'].includes(status)) { nav = withNowhere(nav, 'nogps'); }
    if (screen === 'runSetup' || walking()) render();
  });
}
function endGps() { if (stopGps) stopGps(); stopGps = null; gps = { status: 'idle', speed: null, at: 0, pos: null }; }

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
const longestText = (keys) => Math.max(0, ...keys.map((k) => { const b = S.beatOf(story, k); return Math.max(...Object.values(b.levels).map((t) => String(t).length)); })) ;
const textOfLength = (n) => 'w '.repeat(Math.round(n / 6)); // about six letters a word, for timing the stop
const live = (o, pos) => ({ ...o, dist: distanceMeters(pos, o), bearing: bearingDegrees(pos, o) });

// The ways for this round when there is a destination: street distances from here, to the destination and from each way.
async function tripWays(data, next, round) {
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
  const stop = tripStop(t, textOfLength(longestText(next.map((x) => x.id))));
  const p = tripPlan(t, { now, direct, stop });
  if (t.direct && canRecover(t, p)) t = { ...t, direct: false, lateBy: null, lateSince: null, said: null };
  const plan = { ...p, slack: t.direct ? 0 : p.slack, dest: t.dest, toHere, toDest };
  const options = pickWays(here, data, next, { round, plan }).map((o) => ({ ...o, toDest: o.thing === DEST ? 0 : toDest(o) }));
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

// Reached the destination: the story ends there, the way "Stop here" ends it.
function arriveDest() {
  const now = Date.now();
  session = { ...session, trip: { ...session.trip, arrivedAt: now, leg: null } };
  stop();
  session = S.finishStory(G.dropGoal(session, story), story);
  persist(); go('ended'); speakEnding();
}

// ---------- choosing by walking ----------
// What waits at the places you are shown: the same three beats practice would offer (started stories first),
// with the kinds of place each happens at.
const nextBeats = () => S.offerFor(session, story).map((key) => ({ id: key, livesAt: S.beatOf(story, key).livesAt || [] }));

async function loadMapAndPick() {
  const round = nav.round;
  const rerolls = nav.rerolls;
  const { lat, lon } = nav.pos;
  const { covered, data } = await map.around(lat, lon);
  if (!nav || nav.round !== round || screen !== 'choose') return;
  mapData = data; navCell = tileKey(lat, lon);
  if (!covered) nav = withNowhere(nav, 'outside');
  else {
    const next = nextBeats();
    const options = session.trip ? await tripWays(data, next, session.round + nav.rerolls) : pickTargets(nav.pos, data, next, { round: session.round + nav.rerolls });
    if (!options || !nav || nav.round !== round || nav.rerolls !== rerolls || screen !== 'choose') return;
    if (!options.length) nav = withNowhere(nav, 'empty');
    else {
      nav = withOptions(nav, options);
      const places = nav.options.filter((o) => o.thing !== DEST);
      session = S.setOffer(session, story, places.map((o) => o.thing));
      const t = session.trip;
      session = G.setGoal(session, story, places, { pace: settings.pace, ...(t ? { latest: t.by - margin((t.by - Date.now()) / 1000) * 1000 } : {}) });
      persist();
      const goal = G.currentGoal(session, story);
      if (goal) speak(goal.line);
      const promises = G.listGoals(session, story).promises;
      const promiseOf = (o) => (o.thing === DEST ? '' : promises[o.thing] || S.beatOf(story, o.thing).promise);
      const words = nav.options.filter(promiseOf).map((o) => `${promiseOf(o)} ${o.name}.`).join(' ');
      speak(words || sayOptions(nav.options), goal ? { queue: true } : undefined);
    }
  }
  if (nav.pos) nav = withWhere(nav, whereAmI(nav.pos, data));
  render();
}

function onFix(c) {
  if (!walking()) return;
  const first = !nav.pos;
  const r = step(nav, { lat: c.latitude, lon: c.longitude, t: Date.now(), accuracy: c.accuracy, speed: c.speed, heading: c.heading }, { pace: settings.pace });
  nav = r.nav;
  if (first) { loadMapAndPick(); return; }
  if (mapData) {
    nav = withWhere(nav, whereAmI(nav.pos, mapData));
    const cell = tileKey(nav.pos.lat, nav.pos.lon);
    if (cell !== navCell) { navCell = cell; map.around(nav.pos.lat, nav.pos.lon).then((d) => { mapData = d.data; }); }
  }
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
  paintNav();
  for (const line of r.say) speak(line, { queue: true });
  if (r.arrived) arrive(r.arrived, r.level);
}

function arrive(option, level) {
  const name = nameOf(option.thing);
  session = S.finishEffort(S.chooseLead(session, option.thing, 'place'), story, level, { place: option.kind });
  session = G.resolveGoal(session, story, option);
  if (session.trip) session = { ...session, trip: arriveAt(session.trip, { now: Date.now(), thing: option.thing, meters: route ? streetMeters(route.local, route.hereField, nav.pos) : null }) };
  tmp.note = option.name;
  persist(); go('found');
  const payoff = G.listGoals(session, story).payoff;
  if (payoff) { speak(payoff); speak(sayFound(name, session.last.text), { queue: true }); } else speak(sayFound(name, session.last.text));
  if (session.last.fragment) speak(session.last.fragment.text, { queue: true });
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
  const g = loadGame();
  if (g) {
    if (g.settings) settings = { ...settings, ...g.settings };
    if (typeof g.muted === 'boolean') setMuted(g.muted);
    // A game saved by any earlier build carries on: S.upgradeSave fills new keys and lets go of what no longer exists.
    const up = g.session && g.session.phase !== 'ended' ? S.upgradeSave(g.session, story) : null;
    // A walk saved with a destination keeps it, unless it is long past its time. Saves from before have none.
    if (up) { const trip = upgradeTrip(up.trip, Date.now()); const { trip: _old, ...rest } = up; saved = { ...g, session: trip ? { ...rest, trip } : rest }; }
    if (g.tripDraft && typeof g.tripDraft === 'object') draft = { ...draft, dest: g.tripDraft.dest || null, by: typeof g.tripDraft.by === 'string' ? g.tripDraft.by : '', blocked: !!g.tripDraft.dest, kind: null, verdict: '' };
  }
  if (urlStretch) settings.stretch = urlStretch;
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
