// Every screen is a plain function from the game's current state to HTML text.
import { PACES, perKm, LOCATION_WORDS, locationSteps } from './30-feel-the-pace.js';
import { GAME_NAME } from './05-name-the-game.js';
import { landingPicture } from './45-draw-the-landing.js';
import { listWhatIHave } from '../30-tell-the-story/70-list-what-i-have.js';
import { formatDistance, turnNeeded } from '../35-find-your-way/10-measure-the-ground.js';
import { KIND_LABEL } from '../35-find-your-way/30-pick-the-targets.js';
import { listGoals, secondsLeft } from '../30-tell-the-story/80-keep-the-goals.js';
import { moveFor, beatOf, storyOf, closedStories, MAX_PLAYERS } from '../30-tell-the-story/30-play-the-session.js';
import { planTurns } from '../30-tell-the-story/10-judge-the-group.js';
import { recap } from '../30-tell-the-story/40-recap-the-story.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = (t) => String(t).split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
const icon = (c, cls = '') => `<span class="icon ${cls}" aria-hidden="true">${c.icon || ''}</span>`;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`.replace(/^(\d+):60$/, (_, m) => `${+m + 1}:00`);
// What a player says happened in a set, for the three levels inside.
const SET_SAID = [['success', 'Did the whole set'], ['slip', 'Did part of it'], ['fail', 'Stopped early']];

const header = (v, { inGame }) => `
<header class="bar"><span></span><span>
${inGame ? '<button class="link" data-act="have">What I have</button> <button class="link" data-act="recap">So far</button> ' : ''}<button class="link" data-act="mute">${v.muted ? 'Voice off' : 'Voice on'}</button></span></header>`;

const ARROW = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3 L60 34 H41 V61 H23 V34 H4 Z"/></svg>';
// What sits behind the one small icon: privacy, licence, map credit and the build id. Nothing else carries them.
export const aboutHtml = (build) => `<p>The game and your progress stay on this phone. The one thing sent out is a street address you type, to an address lookup (Photon, OpenStreetMap data) through this site.</p>
<p>Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the ODbL.</p>
<p>GPL-3.0-only. <a href="./ATTRIBUTION.txt">Attribution</a>, <a href="./LICENSE.txt">licence</a>.</p>
${build ? `<p>Build ${esc(build)}.</p>` : ''}`;
export const turnFor = (o, heading) => (typeof heading === 'number' ? turnNeeded(o.bearing, heading) : o.bearing);

function navScreen(v) {
  const n = v.nav;
  const top = `<header class="bar"><span></span><span><button class="link" data-act="have">What I have</button> <button class="link" data-act="mute">${v.muted ? 'Voice off' : 'Voice on'}</button></span></header>`;
  if (n.phase === 'finding') {
    return n.rerolls && n.pos ? `${top}<p class="walk-note">Looking for new places.</p>`
      : `${top}<p class="you">Finding where you are.</p><div class="where" id="where">...</div><p class="walk-note">Keep still a moment.</p>`;
  }
  if (n.phase === 'nowhere') {
    const title = { outside: 'Outside New York', nogps: 'We can’t find you' }[n.why] || 'Nothing nearby';
    const words = {
      outside: 'The walk only works inside New York City, and your phone says you are somewhere else.',
      nogps: LOCATION_WORDS[v.gps && v.gps.status] || 'Your phone gave no location.',
    }[n.why] || 'Nothing with a name is close by. Keep walking and we will look again.';
    return `${top}<h1>${title}</h1>
<p>${esc(words)}</p>
<div class="row"><button class="primary" data-act="tryAgain">Try again</button><button data-act="home">Back</button></div>`;
  }
  const promises = listGoals(v.session, v.story).promises;
  // Each way shows what waits there: the storylet's icon, and the promise of going (the goal's, on a choice leg).
  const what = (o) => { let b = null; try { b = beatOf(v.story, o.thing); } catch { /* not a storylet */ } return { b, promise: promises[o.thing] || (b && b.promise) || '' }; };
  const ways = n.options.map((o, i) => { const w = what(o); return `<div class="way" data-way="${i}"><span class="arrow" style="--turn:${turnFor(o, n.heading).toFixed(0)}deg">${ARROW}</span><div class="num" id="dist-${i}">${formatDistance(o.dist)}</div><div class="what">${w.b ? storyIcon(v, o.thing, 'small') : ''}<b>${esc(KIND_LABEL[o.kind] || 'Place')}</b> ${esc(o.name)}${w.promise ? `<span class="promise"> ${esc(w.promise)}</span>` : ''}</div></div>`; }).join('');
  return `${top}
<p class="you">You are on</p>
<div class="where" id="where">${esc(n.where && n.where.label ? n.where.label : 'Off the named streets')}</div>
${v.tripLine ? `<p class="trip" id="trip">${esc(v.tripLine)}</p>` : ''}${goalBlock(v)}
${ways}
<p class="north-up" id="north-up">${n.headingFrom ? '' : 'Arrows point north until you start walking.'}</p>
${n.headingFrom === 'compass' || !v.canCompass ? '' : '<p><button class="link" data-act="compass">Turn on compass</button></p>'}
`;
}

// A storylet's own drawing when it has one, else its story's.
const storyIcon = (v, key, cls) => { const b = beatOf(v.story, key); return icon(b.icon ? b : storyOf(v.story, key), cls); };

export const timeLeftText = (s) => (s >= 0 ? `You have ${mmss(s)} left.` : 'You are late. Keep going.');

// A goal's short words read well after "You reached" for all but these.
const SAID = { 'transit-below': 'the stairs down', 'choice-down': 'the way down', 'choice-hour': 'the quiet hour' };
export function goalSentence(x) {
  const what = SAID[x.id] || x.short;
  if (x.status === 'met') return `You reached ${what}.`;
  if (x.why === 'late') return `You were too late for ${what}.`;
  if (x.why === 'ended') return `The walk ended before you reached ${what}.`;
  return `You went another way instead of ${what}.`;
}

// The goal for this walk; in full, what happened to the others, a sentence each.
export function goalBlock(v, { full = false } = {}) {
  const g = listGoals(v.session, v.story);
  if (full) return g.log.length ? `<ul class="lines goals">${g.log.map((x) => `<li data-goal="${x.status}">${esc(goalSentence(x))}</li>`).join('')}</ul>` : '';
  if (!g.current) return '';
  const left = secondsLeft(v.session);
  return `<p class="goal" id="goal">${esc(g.current.line)}</p>${left == null ? '' : `<p class="goal" id="goal-time">${timeLeftText(left)}</p>`}`;
}

// What this arrival did to the goal you had, if you had one.
const reachedLine = (v) => {
  const x = listGoals(v.session, v.story).log.at(-1);
  const logged = v.session.goals && v.session.goals.log.at(-1);
  return x && logged && logged.round === v.session.round ? `<p class="meta" id="outcome">${esc(goalSentence(x))}</p>\n` : '';
};

export const screens = {
  landing() {
    return `<div class="landing">
${landingPicture()}
<h1>${esc(GAME_NAME)}</h1>
<div class="row"><button class="primary big-button" data-act="enter">Start</button></div>
</div>`;
  },

  have(v) {
    const r = listWhatIHave(v.session, v.story);
    return `${header(v, { inGame: false })}
<h1>What I have</h1>
${r.people.length ? `<ul class="things">
${r.people.map((p) => `<li class="thing found" data-person="${p.id}">${icon(p)}<span class="label"><strong>${esc(p.name)}</strong><span class="small">${esc(p.latest)}</span></span></li>`).join('')}
</ul>` : '<p class="small">Nobody yet.</p>'}
${r.stories.length ? `<ul class="things">
${r.stories.map((s) => `<li class="thing ${s.closed ? 'found' : 'missing'}" data-story="${s.id}" data-closed="${s.closed}">${icon(s)}<span class="label"><strong>${esc(s.name)}</strong><span class="small">${s.closed ? 'You heard the whole story.' : `${s.done} of ${s.total} parts so far`}</span></span></li>`).join('')}
</ul>` : ''}
${goalBlock(v, { full: true }) ? `<h2>Goals</h2>${goalBlock(v, { full: true })}` : ''}
<div class="row"><button class="primary" data-act="backFromHave">Back</button>${v.session && v.session.phase !== 'ended' ? `<button data-act="endWalk">${v.session.mode === 'run' ? 'End the walk' : 'Stop lifting'}</button>` : ''}</div>`;
  },

  home(v) {
    const s = v.saved;
    return `${header(v, { inGame: false })}
<h1>${esc(GAME_NAME)}</h1>
<div class="row"><button class="primary" data-act="runSetup">Run</button><button data-act="workoutSetup">Lift</button></div>
${s ? `<p><button class="link" data-act="resume">${s.mode === 'run' ? 'Continue your walk' : 'Continue lifting'}</button></p>` : ''}`;
  },

  runSetup(v) {
    const st = v.settings;
    const gps = v.gps;
    return `${header(v, { inGame: false })}
<h1>Run</h1>
<h2>Pace</h2>
${PACES.map((p) => `<label><input type="radio" name="pace" data-set="pace" value="${p.speed}" ${st.pace === p.speed ? 'checked' : ''}> ${p.label}, ${p.speed} m/s, about ${perKm(p.speed)} per km</label>`).join('')}
${locationBlock(v)}${tripBlock(v)}
<div class="row"><button class="primary" data-act="beginRun" ${gps.status !== 'granted' || (v.trip && v.trip.blocked) ? 'disabled' : ''}>Begin</button><button data-act="home">Back</button></div>`;
  },

  workoutSetup(v) {
    const st = v.settings;
    return `${header(v, { inGame: false })}
<h1>Lift</h1>
<h2>Players</h2>
<ul class="lines">${st.setupPlayers.map((n, i) => `<li>${esc(n)} <button class="link" data-act="removeSetupPlayer" data-i="${i}">remove</button></li>`).join('')}</ul>
${st.setupPlayers.length < MAX_PLAYERS ? `<div class="row"><input type="text" id="newname" placeholder="A name" aria-label="Player name" maxlength="20"><button data-act="addSetupPlayer">Add</button></div>` : ''}
<h2>Dumbbells</h2>
<select data-set="dumbbells" aria-label="Number of dumbbells">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${st.dumbbells === n ? 'selected' : ''}>${n}</option>`).join('')}</select>${st.dumbbells < st.setupPlayers.length ? '\n<p class="small">Fewer dumbbells than players: take turns, and copy the move without weight while you wait.</p>' : ''}
<div class="row"><button class="primary" data-act="beginWorkout" ${st.setupPlayers.length ? '' : 'disabled'}>Begin</button><button data-act="home">Back</button></div>`;
  },

  opening(v) {
    return `${header(v, { inGame: true })}
${paras(v.story.opening.opening)}`;
  },

  // Choosing is walking: the three ways on the screen are places to go to. Where there is nothing to walk to (lifting) the page never
  // shows this screen: the engine puts forward its first-ranked beat. There is no button that picks a story.
  choose(v) {
    if (v.nav) return navScreen(v);
    return header(v, { inGame: true });
  },

  effort(v) {
    return workoutEffort(v, v.tmp.effort, beatOf(v.story, v.session.current));
  },

  report(v) {
    const s = v.session;
    const ex = moveFor(v.story, s.current);
    const reports = v.tmp.reports || {};
    const all = s.players.every((p) => reports[p.id]);
    return `${header(v, { inGame: true })}
<h1>${esc(ex.name)}</h1>
<p>The phone can&#39;t see you lift, so tell it how the set went.</p>
${s.players.map((p) => `<div class="who"><span class="name">${esc(p.name)}</span><span class="levels">${SET_SAID.map(([l, said]) => `<button data-act="report" data-player="${p.id}" data-level="${l}" aria-pressed="${reports[p.id] === l}">${said}</button>`).join('')}</span></div>`).join('')}
${s.players.length < MAX_PLAYERS ? `<p><button class="link" data-act="addPlayerPrompt">Add a player</button></p>${v.tmp.addingPlayer ? addPlayerForm() : ''}` : ''}
<div class="row"><button class="primary" data-act="doneReport" ${all ? '' : 'disabled'}>Go on with the story</button></div>`;
  },

  found(v) {
    const s = v.session;
    const f = s.last;
    return `${header(v, { inGame: true })}
${s.goals && s.goals.payoff ? paras(s.goals.payoff) + '<hr>' : ''}<h1${f.closes ? ' data-closed="true"' : ''}>${storyIcon(v, f.key, 'inline')}${esc(f.storyName)}</h1>
${reachedLine(v)}${paras(f.text)}${f.fragment ? `\n<hr><div class="fragment" data-arc="${esc(f.fragment.arc)}" data-at="${esc(f.fragment.at)}">${icon(f.fragment, 'inline')}${paras(f.fragment.text)}</div>` : ''}`;
  },

  recap(v) {
    const r = recap(v.session || { done: [] }, v.story);
    return `${header(v, { inGame: false })}
<h1>So far</h1>
${recapBlock(r)}
<div class="row"><button class="primary" data-act="backFromRecap">Back</button></div>`;
  },

  ended(v) {
    const s = v.session;
    const e = s.ending;
    const here = v.tmp && v.tmp.arrivedLine ? `<p class="meta" id="arrived">${esc(v.tmp.arrivedLine)}</p>` : '';
    const closed = closedStories(s, v.story).map((id) => v.story.stories.find((x) => x.id === id));
    return `${header(v, { inGame: false })}
<h1>${esc(e.name)}</h1>
${here}${paras(e.text)}${(e.settled || []).length ? `\n<hr>${e.settled.map((x) => `<div class="fragment" data-settled="${esc(x.arc)}">${icon(x, 'inline')}${paras(x.text)}</div>`).join('')}` : ''}
${closed.length ? `<hr><ul class="things">${closed.map((x) => `<li class="thing found">${icon(x)}<span class="label"><strong>${esc(x.name)}</strong></span></li>`).join('')}</ul>` : ''}
<div class="row"><button class="primary" data-act="again">Again</button></div>`;
  },
};

function locationBlock(v) {
  const g = v.gps;
  const words = LOCATION_WORDS[g.status];
  const steps = locationSteps(g.status, v.browser);
  const speed = g.status === 'granted' && g.speed != null ? `Your location is on. You are moving at ${g.speed.toFixed(1)} meters a second.` : words;
  return `<div id="gps-status" class="location">
${words ? `<p>${esc(speed)}</p>` : ''}
${steps.length ? `<ol>${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
${g.status === 'asking' || g.status === 'granted' ? '' : `<div class="row"><button class="primary" data-act="useLocation">${g.status === 'idle' ? 'Use my location' : 'Try again'}</button></div>`}
</div>`;
}

// Get there on time (37-get-there-on-time): where to and by when. Both can stay empty.
// v.trip: { query, results: [{ name, kind, placeKind }], dest: { name }, by: '18:30', verdict: 'one line', blocked }
export function tripBlock(v) {
  const t = v.trip || {};
  const results = (t.results || []).map((r, i) => `<li><button class="link" data-act="pickDest" data-i="${i}">${esc(r.name)}</button></li>`).join('');
  return `<h2>To</h2>
${t.dest ? `<p id="to-dest">${esc(t.dest.name)} <button class="link" data-act="clearDest">Clear</button></p>` : `<input type="search" id="to-q" aria-label="Destination" placeholder="Place or street" value="${esc(t.query || '')}" autocomplete="off">
<ul class="lines" id="to-list">${results}</ul>`}
<h2>By</h2>
<input type="time" data-set="by" aria-label="Arrive by" value="${esc(t.by || '')}">
<p id="to-verdict">${esc(t.verdict || '')}</p>`;
}

const recapBlock = (r) => (r.lines.length ? `<p>${esc(r.intro)}</p><ul class="lines">${r.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p><button class="link" data-act="speakRecap">Read it aloud</button></p>` : `<p>${esc(r.intro)}</p>`);

const addPlayerForm = () => `<div class="row"><input type="text" id="newname" placeholder="A name" aria-label="Player name" maxlength="20"><button data-act="addPlayer">Add</button></div>`;

function workoutEffort(v, e, b) {
  const ex = e.ex;
  const s = v.session;
  const names = (ids) => ids.map((id) => esc(s.players.find((p) => p.id === id).name)).join(', ');
  const turn = e.turns[e.turn];
  const shared = e.turns.length > 1;
  return `${header(v, { inGame: false })}
<h1>${esc(ex.name)}</h1>
<p>${esc(b.lead)}</p>
<p><strong>Do this:</strong> ${esc(ex.doText)}</p>
<p><strong>Or swap in:</strong> ${esc(ex.swap)}</p>
<p class="meta">Everyone, ${ex.seconds} seconds.${shared ? ` ${e.turns.length} turns.` : ''}</p>
${shared ? `<p class="meta" id="turn">Turn ${e.turn + 1} of ${e.turns.length}: ${names(turn.holders)} hold${turn.holders.length === 1 ? 's' : ''} the weights. ${turn.mirrors.length ? `${names(turn.mirrors)} copy the move with no weight.` : ''}</p>` : ''}
${e.started ? `
<div class="big" id="clock">${mmss(e.remaining)}</div>
<p class="say" id="line">${esc(e.text || '')}</p>
<div class="row"><button data-act="setDone">Set done</button></div>
` : e.between ? `
<p class="say">Pass the weights.</p>
<div class="row"><button class="primary" data-act="startEffort">Start turn ${e.turn + 1}</button></div>
` : `
<div class="row"><button class="primary" data-act="startEffort">Start</button></div>`}`;
}

export { planTurns };
