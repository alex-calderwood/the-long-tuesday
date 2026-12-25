// Wires the screens to the story engine. All the writing comes from story.json, built from 10-write-the-story.
import { screens, esc, heldText } from './50-draw-the-screens.js';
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
import { pickTargets } from '../35-find-your-way/30-pick-the-targets.js';
import { sayOptions, sayFound } from '../35-find-your-way/50-say-it-short.js';
import { formatDistance } from '../35-find-your-way/10-measure-the-ground.js';
import { turnFor, timeLeftText } from './50-draw-the-screens.js';
import * as G from '../30-tell-the-story/80-keep-the-goals.js';

const app = document.getElementById('app');
const STRETCHES = [20, 30, 60, 90, 120, 180];
const urlStretch = Number(new URLSearchParams(location.search).get('stretch')) || null;

let story;
let session = null;
let screen = 'landing';
let settings = { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] };
let gps = { status: 'idle', speed: null, at: 0 };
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

const stretchOptions = () => (urlStretch && !STRETCHES.includes(urlStretch) ? [urlStretch, ...STRETCHES] : STRETCHES);
const walking = () => !!(session && session.mode === 'run' && settings.source === 'gps' && screen === 'choose' && nav);
const view = () => ({ nav: walking() ? nav : null, canCompass: typeof window.DeviceOrientationEvent !== 'undefined', browser: browserKind(navigator.userAgent), story, session, settings, tmp, gps, saved, muted: isMuted(), stretchOptions: stretchOptions() });
// Updating: a newer build reloads the page between legs, and the session picks up where it was.
const RESUME_FLAG = 'running-story-resume';
const updater = makeUpdater({
  fetchVersion: async () => (await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })).json(),
  safe: () => isSafeMoment({ screen, walkingFix: !!(nav && nav.pos), speaking: isSpeaking(), busy: !!timer }),
  save: () => { persist(); try { if (session && session.phase !== 'ended') sessionStorage.setItem(RESUME_FLAG, '1'); } catch { /* fine */ } },
  reload: () => location.reload(),
});
const persist = () => saveGame({ settings, muted: isMuted(), mode: session && session.mode, session });

function render() { document.body.classList.toggle('dark', walking()); app.innerHTML = screens[screen](view()); }
function go(name) {
  clearTimer(); screen = name; tmp.addingPlayer = false;
  // Choosing by walking: a fresh walk each round, kept while you look at What I have or the recap and come back.
  if (name === 'choose' && session && session.mode === 'run' && settings.source === 'gps' && (!nav || nav.round !== session.round)) nav = { ...newNav(), round: session.round };
  if (name === 'choose' && nav && session && session.mode === 'run' && settings.source === 'gps') keepAwake(); // a sleeping screen stops the location readings
  render(); window.scrollTo(0, 0);
}
function clearTimer() { if (timer) clearInterval(timer); timer = null; if (wake) { try { wake.release(); } catch { /* ignore */ } wake = null; } }
async function keepAwake() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch { /* not allowed: fine */ } }
const nameOf = (key) => S.beatOf(story, key).storyName;
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
// Lifting: the beat's lines and the move's lines, taken in turn.
const weave = (a, b) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);
const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

function speakFound() { speak(session.last.text); }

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
  usePractice() { settings.source = 'practice'; endGps(); nav = null; persist(); render(); },
  mute() { setMuted(!isMuted()); persist(); render(); },
  runSetup() { go('runSetup'); },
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
  pick(el) {
    const key = el.dataset.beat;
    session = S.chooseLead(session, key);
    if (session.mode === 'run') { setUpRunEffort(); speak(S.beatOf(story, key).lead); }
    else { setUpWorkoutEffort(); speak(`${tmp.effort.ex.name}. ${S.beatOf(story, key).lead}`); }
    go('effort');
  },
  backToChoose() { stop(); session = S.chooseAgain(session); go('choose'); },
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
  finish() { stop(); session = S.finishStory(G.dropGoal(session, story), story); persist(); go('ended'); speak(session.ending.text); },
  again() { stop(); endGps(); nav = null; forgetGame(); session = null; saved = null; persist(); go('home'); },
  recap() { if (screen === 'recap') return; tmp.recapBack = screen; go('recap'); speak(recap(session || { done: [] }, story).spoken); },
  speakRecap() { speak(recap(session || { done: [] }, story).spoken); },
  backFromRecap() { stop(); go(tmp.recapBack || 'home'); },
};

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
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
  persist(); if (k === 'source') render();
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
  stopGps = watchSpeed((speed, at, coords) => { gps.speed = speed; gps.at = at; if (coords) onFix(coords); }, (status) => {
    gps.status = status;
    if (walking() && nav.phase === 'finding' && !nav.pos && !['asking', 'granted'].includes(status)) { nav = withNowhere(nav, 'nogps'); }
    if (screen === 'runSetup' || walking()) render();
  });
}
function endGps() { if (stopGps) stopGps(); stopGps = null; gps = { status: 'idle', speed: null, at: 0 }; }

// ---------- choosing by walking ----------
// What waits at the places you are shown: the same three beats practice would offer (started stories first),
// with the kinds of place each happens at.
const nextBeats = () => S.offerFor(session, story).map((key) => ({ id: key, livesAt: S.beatOf(story, key).livesAt || [] }));

async function loadMapAndPick() {
  const round = nav.round;
  const { lat, lon } = nav.pos;
  const { covered, data } = await map.around(lat, lon);
  if (!nav || nav.round !== round || screen !== 'choose') return;
  mapData = data; navCell = tileKey(lat, lon);
  if (!covered) nav = withNowhere(nav, 'outside');
  else {
    const options = pickTargets(nav.pos, data, nextBeats(), { round: session.round + nav.rerolls });
    if (!options.length) nav = withNowhere(nav, 'empty');
    else {
      nav = withOptions(nav, options);
      session = S.setOffer(session, story, options.map((o) => o.thing));
      session = G.setGoal(session, story, nav.options, { pace: settings.pace });
      persist();
      const goal = G.currentGoal(session, story);
      if (goal) speak(goal.line);
      const promises = G.listGoals(session, story).promises;
      const promiseOf = (o) => promises[o.thing] || S.beatOf(story, o.thing).promise;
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
  paintNav();
  for (const line of r.say) speak(line, { queue: true });
  if (r.arrived) arrive(r.arrived, r.level);
}

function arrive(option, level) {
  const name = nameOf(option.thing);
  session = S.finishEffort(S.chooseLead(session, option.thing), story, level, { place: option.kind });
  session = G.resolveGoal(session, story, option);
  tmp.note = option.name;
  persist(); go('found');
  const payoff = G.listGoals(session, story).payoff;
  if (payoff) { speak(payoff); speak(sayFound(name, session.last.text), { queue: true }); } else speak(sayFound(name, session.last.text));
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
    if (up) saved = { ...g, session: up };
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
