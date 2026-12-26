// Every screen is a plain function from the game's current state to HTML text.
import { PACES, perKm, LOCATION_WORDS, locationSteps } from './30-feel-the-pace.js';
import { GAME_NAME } from './05-name-the-game.js';
import { landingPicture } from './45-draw-the-landing.js';
import { fillTheMenu } from '../engine/70-fill-the-menu.js';
import { clockText } from '../trip/60-say-the-time.js';
import { formatDistance, turnNeeded } from '../navigation/10-measure-the-ground.js';
import { placeLabel } from '../navigation/30-pick-the-targets.js';
import { listGoals, secondsLeft } from '../engine/80-keep-the-goals.js';
import { moveFor, beatOf, storyOf, closedStories, MAX_PLAYERS } from '../engine/30-play-the-session.js';
import { planTurns } from '../engine/10-judge-the-group.js';
import { esc, placeCard, sign, speech, stop, steps, roadLine, pickOne, nearness } from './48-draw-the-parts.js';

import { placesButton, placesHtml } from './49-draw-the-places.js';

export { esc };

const paras = (t) => String(t).split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
const icon = (c, cls = '') => `<span class="icon ${cls}" aria-hidden="true">${c.icon || ''}</span>`;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`.replace(/^(\d+):60$/, (_, m) => `${+m + 1}:00`);
// What a player says happened in a set, for the three levels inside.
const SET_SAID = [['success', 'Did the whole set'], ['slip', 'Did part of it'], ['fail', 'Stopped early']];

// The one small icon (privacy, license, map credit, build) is put wherever data-about is: the empty left end of the bar, or the foot of the
// landing and home screens. It is part of the page, so it scrolls with it and never lies over anything.
const header = (v, { inGame = false, about = true } = {}) => `
<header class="bar"><span${about ? ' data-about' : ''}></span><span>
${inGame ? '<button class="link" data-act="menu">Menu</button> ' : ''}<button class="link" data-act="mute">${v.muted ? 'Voice off' : 'Voice on'}</button></span></header>`;
const aboutFoot = '<div class="foot" data-about></div>';

// What sits behind the one small icon: privacy, license, map credit and the build id. Nothing else carries them.
export const aboutHtml = (build) => `<p>The game and your progress stay on this phone. An address you type goes to an address lookup (Photon, OpenStreetMap data) through this site. Outside New York a house number also goes to the US Census Bureau’s lookup. Roughly where you are, to about 10 km, goes with it there, and the map comes from OpenStreetMap by the square of about 5 km you are in.</p>
<p>Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the ODbL.</p>
<p>GPL-3.0-only. <a href="./ATTRIBUTION.txt">Attribution</a>, <a href="./LICENSE.txt">licence</a>.</p>
${build ? `<p>Build ${esc(build)}.</p>` : ''}`;
// Which way north is, as the phone is held.
export const northFor = (heading) => (typeof heading === 'number' ? -heading : 0);
export const turnFor = (o, heading) => (typeof heading === 'number' ? turnNeeded(o.bearing, heading) : o.bearing);

function navScreen(v) {
  const n = v.nav;
  const top = header(v, { inGame: true });
  if (n.phase === 'finding') {
    return n.rerolls && n.pos ? `${top}<p class="walk-note">Looking for new places.</p>`
      : n.pos ? `${top}<p class="you">Loading the map around you.</p><p class="walk-note">Outside New York this can take up to a minute. You can start walking.</p>`
      : `${top}<p class="you">Finding where you are.</p><div class="where" id="where">...</div><p class="walk-note">Keep still a moment.</p>`;
  }
  if (n.phase === 'nowhere') {
    const title = { nomap: 'No map yet', nogps: 'We can’t find you' }[n.why] || 'Nothing nearby';
    const words = {
      nomap: 'The map for where you are did not come. Check your connection and try again.',
      nogps: LOCATION_WORDS[v.gps && v.gps.status] || 'Your phone gave no location.',
    }[n.why] || 'Nothing with a name is close by. Keep walking and we will look again.';
    return `${top}<h1>${title}</h1>
<p>${esc(words)}</p>
<div class="row"><button class="primary" data-act="tryAgain">Try again</button><button data-act="home">Back</button></div>`;
  }
  const promises = listGoals(v.session, v.story).promises;
  // Each way shows what waits there: the storylet's icon, and the promise of going (the goal's, on a choice leg).
  const what = (o) => { let b = null; try { b = beatOf(v.story, o.thing); } catch { /* not a storylet */ } return { b, promise: promises[o.thing] || (b && b.promise) || '' }; };
  const ways = n.options.map((o, i) => {
    const w = what(o);
    return placeCard({ i, turn: turnFor(o, n.heading), north: northFor(n.heading), distance: formatDistance(o.dist), kind: o.kind, label: placeLabel(o), name: o.name, icon: w.b ? storyIcon(v, o.thing, 'small') : '', words: w.promise, near: nearness(o.dist, o.from) });
  }).join('');
  return `${top}
${sign('You are on', n.where && n.where.label ? n.where.label : 'Off the named streets', 'where')}
${v.tripLine ? `<p class="trip" id="trip">${esc(v.tripLine)}</p>` : ''}${goalBlock(v)}
${n.seen ? `<div class="seen" id="seen" data-seen="${esc(n.seen.key)}">${paras(n.seen.text)}</div>` : ''}
${ways}
<p><button class="all-places" data-act="places"><span id="how-many-places">${placesButton(v.reach ? v.reach.places.length : 0, v.reach && v.reach.loading)}</span></button></p>
<p class="north-up" id="north-up">${n.headingFrom ? '' : 'Arrows point north until you start walking.'}</p>
${n.headingFrom === 'compass' || !v.canCompass ? '' : '<p><button class="link" data-act="compass">Turn on compass</button></p>'}
`;
}

// A storylet's own drawing when it has one, else its story's.
const storyIcon = (v, key, cls) => { const b = beatOf(v.story, key); return icon(b.icon ? b : storyOf(v.story, key), cls); };

export const timeLeftText = (s) => (s >= 0 ? `You have ${mmss(s)} left.` : 'You are late. Keep going.');

// The goal for this walk.
export function goalBlock(v) {
  const g = listGoals(v.session, v.story);
  if (!g.current) return '';
  const left = secondsLeft(v.session);
  return `<p class="goal" id="goal">${esc(g.current.line)}</p>${left == null ? '' : `<p class="goal" id="goal-time">${timeLeftText(left)}</p>`}`;
}

// What became of the goal you had, in the goal's own words. Nothing written: nothing shown.
const goalOutcome = (v, when = () => true) => {
  const x = listGoals(v.session, v.story).log.at(-1);
  return x && x.said && x.round === v.session.round && when(x) ? `<p class="meta" id="outcome">${esc(x.said)}</p>\n` : '';
};

export const screens = {
  landing() {
    return `<div class="landing">
${landingPicture()}
<h1>${esc(GAME_NAME)}</h1>
<div class="row"><button class="primary big-button" data-act="enter">Start</button></div>
${aboutFoot}
</div>`;
  },

  // Everything the player can look up. A part with nothing in it is left out.
  menu(v) {
    const m = fillTheMenu(v.session, v.story);
    const part = (id, title, html) => (html ? `<section id="${id}"><h2>${title}</h2>${html}</section>\n` : '');
    return `${header(v)}
<h1>Menu</h1>
${part('carry', 'What you carry', m.carrying.length && `<ul class="things">${m.carrying.map((t) => `<li class="thing found" data-thing="${esc(t.id)}">${icon(t)}<span class="label"><strong>${esc(t.name)}</strong><span class="small">${esc(t.text)}</span></span></li>`).join('')}</ul>`)}${
  part('happened', 'What has happened', m.happened.length && `<ol class="stops">${m.happened.map((h) => stop(h.kind, h.text, h.where)).join('')}</ol>`)}${
  part('headed', 'Where you are headed', m.goal && `<p>${esc(m.goal)}</p>`)}${
  part('script', 'Script', m.script.length && m.script.map((x) => `<div class="take"><h3>${esc(x.where)}${x.where ? ', ' : ''}${clockText(x.time)}</h3>${x.lines.map((l) => speech(l.who, l.words)).join('')}</div>`).join(''))}<div class="row"><button class="primary" data-act="backFromMenu">Back</button>${v.session && v.session.phase !== 'ended' ? `<button data-act="endWalk">${v.session.mode === 'run' ? 'End the walk' : 'Stop lifting'}</button>` : ''}</div>`;
  },

  home(v) {
    const s = v.saved;
    return `${header(v, { about: false })}
<h1>${esc(GAME_NAME)}</h1>
<div class="row"><button class="primary" data-act="runSetup">Run</button><button data-act="workoutSetup">Lift</button></div>
${s ? `<p><button class="link" data-act="resume">${s.mode === 'run' ? 'Continue your walk' : 'Continue lifting'}</button></p>` : ''}
${aboutFoot}`;
  },

  runSetup(v) {
    const st = v.settings;
    const gps = v.gps;
    return `${header(v)}
<h1>Run</h1>
<h2>Pace</h2>
${PACES.map((p, i) => pickOne({ name: 'pace', set: 'pace', value: p.speed, checked: st.pace === p.speed, title: p.label, note: `${p.speed} m/s, ${perKm(p.speed)} per km`, level: i + 1, of: PACES.length })).join('')}
${locationBlock(v)}${tripBlock(v)}
<div class="row"><button class="primary" data-act="beginRun" ${gps.status !== 'granted' || (v.trip && v.trip.blocked) ? 'disabled' : ''}>Begin</button><button data-act="home">Back</button></div>`;
  },

  workoutSetup(v) {
    const st = v.settings;
    return `${header(v)}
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

  // Every place in reach, on a map and as a list. What waits at each is not said here: this picks where to go, not a story.
  places(v) { return `${header(v)}\n${placesHtml(v.reach.places, v.reach.loading)}`; },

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
${all ? '<div class="row"><button class="primary" data-act="doneReport">Go on with the story</button></div>' : ''}`;
  },

  found(v) {
    const s = v.session;
    const f = s.last;
    return `${header(v, { inGame: true })}
${s.goals && s.goals.payoff ? paras(s.goals.payoff) + roadLine() : ''}<h1${f.closes ? ' data-closed="true"' : ''}>${storyIcon(v, f.key, 'inline')}${esc(f.storyName)}</h1>
${goalOutcome(v)}${paras(f.text)}${f.more ? paras(f.more) : ''}`;
  },

  ended(v) {
    const s = v.session;
    const e = s.ending;
    const here = v.tmp && v.tmp.arrivedLine ? `<p class="meta" id="arrived">${esc(v.tmp.arrivedLine)}</p>` : '';
    const closed = closedStories(s, v.story).map((id) => v.story.stories.find((x) => x.id === id));
    return `${header(v)}
<h1>${esc(e.name)}</h1>
${goalOutcome(v, (x) => x.why === 'ended')}${here}${paras(e.text)}
${closed.length ? `${roadLine()}<ul class="things">${closed.map((x) => `<li class="thing found">${icon(x)}<span class="label"><strong>${esc(x.name)}</strong></span></li>`).join('')}</ul>` : ''}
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

// Get there on time (trip): where to and by when. Both can stay empty.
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

const addPlayerForm = () => `<div class="row"><input type="text" id="newname" placeholder="A name" aria-label="Player name" maxlength="20"><button data-act="addPlayer">Add</button></div>`;

function workoutEffort(v, e, b) {
  const ex = e.ex;
  const s = v.session;
  const names = (ids) => ids.map((id) => esc(s.players.find((p) => p.id === id).name)).join(', ');
  const turn = e.turns[e.turn];
  const shared = e.turns.length > 1;
  return `${header(v, { inGame: true })}
<h1>${esc(ex.name)}</h1>
<p>${esc(b.glimpse)}</p>
<p><strong>Do this:</strong> ${esc(ex.doText)}</p>
<p><strong>Or swap in:</strong> ${esc(ex.swap)}</p>
<p class="meta">Everyone, ${ex.seconds} seconds.${shared ? ` ${e.turns.length} turns.` : ''}</p>
${shared ? `<p class="meta" id="turn">Turn ${e.turn + 1} of ${e.turns.length}: ${names(turn.holders)} hold${turn.holders.length === 1 ? 's' : ''} the weights. ${turn.mirrors.length ? `${names(turn.mirrors)} copy the move with no weight.` : ''}</p>` : ''}
${e.started ? `
<div class="big" id="clock">${mmss(e.remaining)}</div>
${steps(10 - Math.ceil((e.remaining / ex.seconds) * 10), 10, { id: 'set-done' })}
<p class="say" id="line">${esc(e.text || '')}</p>
<div class="row"><button data-act="setDone">Set done</button></div>
` : e.between ? `
<p class="say">Pass the weights.</p>
<div class="row"><button class="primary" data-act="startEffort">Start turn ${e.turn + 1}</button></div>
` : `
<div class="row"><button class="primary" data-act="startEffort">Start</button></div>`}`;
}

export { planTurns };
