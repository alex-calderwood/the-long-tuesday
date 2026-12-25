// Every screen is a plain function from the game's current state to HTML text.
import { PACES, perKm, LOCATION_WORDS, locationSteps } from './30-feel-the-pace.js';
import { GAME_NAME, BUILD } from './05-name-the-game.js';
import { landingPicture } from './45-draw-the-landing.js';
import { listWhatIHave } from '../30-tell-the-story/70-list-what-i-have.js';
import { formatDistance, turnNeeded } from '../35-find-your-way/10-measure-the-ground.js';
import { KIND_LABEL } from '../35-find-your-way/30-pick-the-targets.js';
import { listGoals, secondsLeft } from '../30-tell-the-story/80-keep-the-goals.js';
import { moveFor, beatOf, storyOf, nothingLeft, closedStories, MAX_PLAYERS } from '../30-tell-the-story/30-play-the-session.js';
import { planTurns } from '../30-tell-the-story/10-judge-the-group.js';
import { recap } from '../30-tell-the-story/40-recap-the-story.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = (t) => String(t).split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
const icon = (c, cls = '') => `<span class="icon ${cls}" aria-hidden="true">${c.icon || ''}</span>`;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`.replace(/^(\d+):60$/, (_, m) => `${+m + 1}:00`);
export const LEVEL_WORD = { success: 'success', slip: 'slip', fail: 'fail' };

const header = (v, { inGame }) => `
<header class="bar"><span></span><span>
${inGame ? '<button class="link" data-act="have">What I have</button> <button class="link" data-act="recap">So far</button> ' : ''}<button class="link" data-act="mute">${v.muted ? 'Voice off' : 'Voice on'}</button></span></header>`;

const ARROW = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3 L60 34 H41 V61 H23 V34 H4 Z"/></svg>';
// What sits behind the one small icon: privacy, licence, map credit and the build id. Nothing else carries them.
export const aboutHtml = () => `<p>The game and your progress stay on this phone. The one thing sent out is a street address you type, to an address lookup (Photon, OpenStreetMap data) through this site.</p>
<p>Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the ODbL.</p>
<p>GPL-3.0-only. <a href="./ATTRIBUTION.txt">Attribution</a>, <a href="./LICENSE.txt">licence</a>.</p>
<p>Build ${BUILD}.</p>`;
export const turnFor = (o, heading) => (typeof heading === 'number' ? turnNeeded(o.bearing, heading) : o.bearing);

function navScreen(v) {
  const n = v.nav;
  const top = `<header class="bar"><span></span><span><button class="link" data-act="have">What I have</button> <button class="link" data-act="mute">${v.muted ? 'Voice off' : 'Voice on'}</button></span></header>`;
  if (n.phase === 'finding') return `${top}<p class="you">Finding you</p><div class="where" id="where">...</div><p class="walk-note">Keep still a moment.</p>`;
  if (n.phase === 'nowhere') {
    const title = { outside: 'Only New York City', nogps: 'No location' }[n.why] || 'No places near';
    const words = { outside: '', nogps: LOCATION_WORDS[v.gps && v.gps.status] || 'No location from your phone.' }[n.why] || 'Nothing named within walking distance.';
    return `${top}<h1>${title}</h1>
${words ? `<p>${esc(words)}</p>` : ''}
<div class="row"><button class="primary" data-act="usePractice">Use practice mode</button>${n.why === 'empty' ? '<button data-act="newPlaces">Look again</button>' : ''}</div>`;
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
<p>${n.headingFrom === 'compass' || !v.canCompass ? '' : '<button class="link" data-act="compass">Turn on compass</button> '}<button class="link" data-act="newPlaces">Other places</button></p>
`;
}

// A storylet's own drawing when it has one, else its story's.
const storyIcon = (v, key, cls) => { const b = beatOf(v.story, key); return icon(b.icon ? b : storyOf(v.story, key), cls); };

export const timeLeftText = (s) => (s >= 0 ? `Time left ${mmss(s)}` : 'Late. Go anyway.');

// The goal for this walk, and a small running list of how the others went.
export function goalBlock(v, { full = false } = {}) {
  const g = listGoals(v.session, v.story);
  if (!g.current && !g.log.length) return '';
  if (full && !g.log.length) return '';
  const rows = (full ? g.log : g.log.slice(-4)).map((x) => `<li data-goal="${x.status}">${x.status}: ${esc(x.short)}${x.why === 'late' ? ' (late)' : ''}</li>`).join('');
  const left = secondsLeft(v.session);
  const clock = left == null ? '' : `<p class="goal" id="goal-time">${timeLeftText(left)}</p>`;
  return `${g.current && !full ? `<p class="goal" id="goal"><span class="small">Goal</span> ${esc(g.current.line)}</p>${clock}` : ''}${g.log.length ? `<p class="small" id="goal-count">Goals: ${g.met} met, ${g.dropped} dropped</p><ul class="lines goals">${rows}</ul>` : ''}`;
}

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
${r.stories.map((s) => `<li class="thing ${s.closed ? 'found' : 'missing'}" data-story="${s.id}" data-closed="${s.closed}">${icon(s)}<span class="label"><strong>${esc(s.name)}</strong><span class="small">${s.closed ? 'done' : `${s.done} of ${s.total}`}</span></span></li>`).join('')}
</ul>` : ''}
${goalBlock(v, { full: true }) ? `<h2>Goals</h2>${goalBlock(v, { full: true })}` : ''}
<div class="row"><button class="primary" data-act="backFromHave">Back</button></div>`;
  },

  home(v) {
    const s = v.saved;
    return `${header(v, { inGame: false })}
<h1>${esc(GAME_NAME)}</h1>
<div class="row"><button class="primary" data-act="runSetup">Run</button><button data-act="workoutSetup">Lift</button></div>
${s ? `<p><button class="link" data-act="resume">Continue (${s.mode === 'run' ? 'run' : 'lift'}, round ${s.session.round})</button></p>` : ''}`;
  },

  runSetup(v) {
    const st = v.settings;
    const gps = v.gps;
    return `${header(v, { inGame: false })}
<h1>Run</h1>
<h2>Pace</h2>
${PACES.map((p) => `<label><input type="radio" name="pace" data-set="pace" value="${p.speed}" ${st.pace === p.speed ? 'checked' : ''}> ${p.label}, ${p.speed} m/s, about ${perKm(p.speed)} per km</label>`).join('')}
<h2>Stretch</h2>
<select data-set="stretch" aria-label="Length of each stretch">${v.stretchOptions.map((o) => `<option value="${o}" ${st.stretch === o ? 'selected' : ''}>${o < 60 ? `${o} seconds` : `${o / 60} minute${o === 60 ? '' : 's'}`}</option>`).join('')}</select>
<h2>Speed from</h2>
<label><input type="radio" name="source" data-set="source" value="gps" ${st.source === 'gps' ? 'checked' : ''}> My phone's location</label>
<label><input type="radio" name="source" data-set="source" value="practice" ${st.source === 'practice' ? 'checked' : ''}> Practice, standing still. Tap "Easing off" when you would slow down.</label>
${st.source === 'gps' ? locationBlock(v) + tripBlock(v) : ''}
<div class="row"><button class="primary" data-act="beginRun" ${st.source === 'gps' && (gps.status !== 'granted' || (v.trip && v.trip.blocked)) ? 'disabled' : ''}>Begin</button><button data-act="home">Back</button></div>`;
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
${paras(v.story.opening.opening)}
<div class="row"><button class="primary" data-act="begin">Go out</button></div>`;
  },

  // Choosing is walking: the three ways on the screen are places to go to. Where nobody can walk (practice, lifting) the page never
  // shows this screen: the engine puts forward its first-ranked beat. There is no button that picks a story.
  choose(v) {
    if (v.nav) return navScreen(v);
    return header(v, { inGame: true });
  },

  effort(v) {
    const e = v.tmp.effort;
    const b = beatOf(v.story, v.session.current);
    return e.kind === 'run' ? runEffort(v, e, b) : workoutEffort(v, e, b);
  },

  report(v) {
    const s = v.session;
    const ex = moveFor(v.story, s.current);
    const reports = v.tmp.reports || {};
    const all = s.players.every((p) => reports[p.id]);
    return `${header(v, { inGame: true })}
<h1>${esc(ex.name)}</h1>
${s.players.map((p) => `<div class="who"><span class="name">${esc(p.name)}</span><span class="levels">${['success', 'slip', 'fail'].map((l) => `<button data-act="report" data-player="${p.id}" data-level="${l}" aria-pressed="${reports[p.id] === l}">${l}</button>`).join('')}</span></div>`).join('')}
${s.players.length < MAX_PLAYERS ? `<p><button class="link" data-act="addPlayerPrompt">Add a player</button></p>${v.tmp.addingPlayer ? addPlayerForm() : ''}` : ''}
<div class="row"><button class="primary" data-act="doneReport" ${all ? '' : 'disabled'}>Done</button></div>`;
  },

  found(v) {
    const s = v.session;
    const f = s.last;
    const left = !nothingLeft(s, v.story);
    return `${header(v, { inGame: true })}
${s.goals && s.goals.payoff ? paras(s.goals.payoff) + '<hr>' : ''}<h1${f.closes ? ' data-closed="true"' : ''}>${storyIcon(v, f.key, 'inline')}${esc(f.storyName)}</h1>
<p class="meta">${LEVEL_WORD[f.level]}${v.tmp.note ? `. ${esc(v.tmp.note)}` : ''}</p>
${paras(f.text)}${f.fragment ? `\n<hr><div class="fragment" data-arc="${esc(f.fragment.arc)}" data-at="${esc(f.fragment.at)}">${icon(f.fragment, 'inline')}${paras(f.fragment.text)}</div>` : ''}
<div class="row">
${left ? '<button class="primary" data-act="next">On</button>' : '<button class="primary" data-act="finish">Home</button>'}
${left ? '<button data-act="finish">Stop here</button>' : ''}
</div>`;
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
  const speed = g.status === 'granted' && g.speed != null ? `Location on. ${g.speed.toFixed(1)} m/s.` : words;
  return `<div id="gps-status" class="location">
${words ? `<p>${esc(speed)}</p>` : ''}
${steps.length ? `<ol>${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
<div class="row">${g.status === 'asking' || g.status === 'granted' ? '' : `<button class="primary" data-act="useLocation">${g.status === 'idle' ? 'Use my location' : 'Try again'}</button>`}<button data-act="usePractice">Practice instead</button></div>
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

function runEffort(v, e, b) {
  const st = v.settings;
  return `${header(v, { inGame: false })}
<h1>${esc(b.storyName)}</h1>
<p>${esc(b.lead)}</p>
<p class="meta">Hold ${st.pace} m/s (about ${perKm(st.pace)} per km) for ${st.stretch < 60 ? `${st.stretch} seconds` : mmss(st.stretch)}.${st.source === 'gps' ? '' : ' Practice.'}</p>
${e.started ? `
<div class="big" id="clock">${mmss(e.stretch - e.hold.elapsed)}</div>
<p class="meta" id="held">${heldText(e)}</p>
<p class="say" id="line">${esc(e.text || '')}</p>
${st.source === 'practice' ? `<div class="row"><button id="easing" data-act="easing" aria-pressed="${e.easing}">Easing off</button></div>` : '<p class="meta" id="speed"></p>'}
` : `
<div class="row"><button class="primary" data-act="startEffort">Start</button></div>`}`;
}

export const heldText = (e) => `Held the pace for ${Math.round(e.hold.held)} of ${Math.round(e.hold.elapsed)} seconds so far. ${e.inBand ? 'Holding.' : 'Not holding.'}`;

function workoutEffort(v, e, b) {
  const ex = e.ex;
  const s = v.session;
  const names = (ids) => ids.map((id) => esc(s.players.find((p) => p.id === id).name)).join(', ');
  const turn = e.turns[e.turn];
  const shared = e.turns.length > 1;
  return `${header(v, { inGame: false })}
<h1>${esc(ex.name)}</h1>
<p>${esc(b.lead)}</p>
<p><strong>Do:</strong> ${esc(ex.doText)}</p>
<p><strong>Swap:</strong> ${esc(ex.swap)}</p>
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
