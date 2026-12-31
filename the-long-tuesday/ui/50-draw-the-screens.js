// Every screen is a plain function from the game's current state to HTML text.
import { PACES, beginLine, paceText, LOCATION_WORDS, locationSteps } from './30-feel-the-pace.js';
import { logo } from './46-draw-the-logo.js';
import { landingPicture } from './45-draw-the-landing.js';
import { fillTheMenu } from '../engine/70-fill-the-menu.js';
import { distanceMeters, formatDistance, turnNeeded } from '../navigation/10-measure-the-ground.js';
import { DEST, STOP, metersInAll } from '../trip/40-keep-the-destination.js';
import { routeLegs, routeTrouble, loopNow, canOneWay, orderCanMatter, marked, meters, MOST_PLACES } from '../trip/50-lay-out-the-route.js';
import { readRoutes, suggest } from '../trip/60-suggest-from-past-routes.js';
import { placeLabel } from '../navigation/30-pick-the-targets.js';
import { listGoals } from '../engine/80-keep-the-goals.js';
import { goalOfTheWalk } from '../engine/76-pick-the-opening.js';
import { moveFor, beatOf, storyOf, closedStories, MAX_PLAYERS } from '../engine/30-play-the-session.js';
import { planTurns } from '../engine/10-judge-the-group.js';
import { dial } from './44-draw-the-compass.js';
import { optionMark, esc, placeCard, directionCard, stop, steps, roadLine, pickOne, backButton, bottomBar } from './48-draw-the-parts.js';

import { wordsFor } from '../engine/78-pick-a-sighting.js';
import { sayWhere, sayChoice } from '../navigation/50-say-it-short.js';
import { settingsHtml, creditsHtml, settingsSign } from './47-draw-the-settings.js';
import { pickMapHtml } from './58-pick-on-the-map.js';

export { esc };

const paras = (t) => String(t).split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
const icon = (c, cls = '') => `<span class="icon ${cls}" aria-hidden="true">${c.icon || ''}</span>`;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`.replace(/^(\d+):60$/, (_, m) => `${+m + 1}:00`);
// What a player says happened in a set, for the three levels inside.
const SET_SAID = [['success', 'Did the whole set'], ['slip', 'Did part of it'], ['fail', 'Stopped early']];

// The bar along the top: the menu on the left while a game is on, the settings on the right as their icon alone.
const header = (v, { inGame = false, settings = true } = {}) => `
<header class="bar">${inGame ? '<button class="link" data-act="menu">Menu</button>' : '<span></span>'}${settings ? `<button class="link sign" data-act="settings" aria-label="Settings">${settingsSign()}</button>` : ''}</header>`;
// "6:30", the phone's own clock, no seconds.
// The script: a cover with the name and the date, then each place with its time, what happened there, and what was said under the name of who said it.
const scriptLine = (l) => (typeof l === 'string' ? `<p>${esc(l)}</p>`
  : l.title ? `<p class="title">${esc(l.title)}</p>`
    : `<div class="speech">${l.by ? `<h4>${esc(capital(l.by))}</h4>` : ''}${l.parts.map((p) => ('say' in p ? `<p>${esc(p.say)}</p>` : `<p class="aside">${esc(p.aside)}</p>`)).join('')}</div>`);
const scriptHtml = (script) => `<div class="script"><div class="cover">${logo()}<p>${esc(new Date(script[0].time).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))}</p></div>${script.map((x) => `<div class="take"><h3><span>${esc(x.where || 'Opening')}</span><span>${clockText(x.time)}</span></h3>${x.lines.map(scriptLine).join('')}</div>`).join('')}</div>`;
const clockText = (ms) => { const d = new Date(ms); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const headWay = (loose) => `Head ${loose.word}`;
export const northFor = (heading) => (typeof heading === 'number' ? turnNeeded(0, heading) : 0);
export const turnFor = (o, heading) => (typeof heading === 'number' ? turnNeeded(o.bearing, heading) : o.bearing);

// How the story begins, over the first thing there is to do: the way to go, or the first move. There until the first scene.
const opening = (v) => (v.session.round === 1 ? paras(v.session.opening) : '');

// The scene you walked away from, under what is next: walking on brings up the arrows, and never takes away what you were reading.
const stillReading = (v) => { const r = v.session.reading; return r ? `<section class="still-reading" id="still-reading"><h2>${esc(r.name)}</h2>${paras(r.text)}</section>` : ''; };

export const MAP_BUSY = 'A lot of map has been asked for today, so the places near you will come later. Keep walking.';
const busyNote = (n) => n.busy ? `<p class="walk-note" id="map-busy">${MAP_BUSY}</p>\n` : '';

function navScreen(v) {
  const n = v.nav;
  const top = header(v, { inGame: true });
  if (n.phase === 'finding') {
    return n.pos ? `${top}${opening(v)}<p class="you">Loading the map around you.</p><p class="walk-note">This can take up to a minute. You can start walking.</p>`
      : `${top}${opening(v)}<p class="you">Finding your location.</p><p class="walk-note">Stand still for a few seconds.</p>`;
  }
  if (n.phase === 'nowhere') {
    const title = { nomap: 'No map yet', nogps: 'Location not available' }[n.why];
    const words = {
      nomap: 'The map for this area did not load. Check your connection and try again.',
      nogps: LOCATION_WORDS[v.gps && v.gps.status] || 'Your phone did not share a location.',
    }[n.why];
    return `${top}<h1>${title}</h1>
<p>${esc(words)}</p>
${bottomBar('<button class="primary" data-act="tryAgain">Try again</button>', backButton('home'))}`;
  }
  // Each way shows what waits there: the storylet's icon, and what they saw there.
  const what = (o) => { let b = null; try { b = beatOf(v.story, o.thing); } catch { /* not a storylet */ } return { b, promise: o.says || (b && wordsFor(v.story, o.thing)) || '' }; };
  const ways = n.options.map((o, i) => {
    if (o.waiting) return '';
    const w = what(o);
    const card = { i, turn: turnFor(o, n.heading), north: northFor(n.heading), distance: formatDistance(o.dist), meters: o.dist, kind: o.kind, label: o.home ? '' : placeLabel(o), name: o.name, n: o.n, no: o.no, mark: o.thing === STOP ? 'next' : o.thing === DEST ? 'dest' : o.no ? 'waiting' : '', icon: w.b ? storyIcon(v, o.thing, 'small') : '', words: w.promise };
    // A stop: its number for a headline, and under it what comes after and the distance over every leg still ahead.
    return placeCard(o.thing === STOP ? { ...card, words: `Stop ${o.n} of ${o.of}: ${o.name}`, icon: '', after: `Then ${esc(o.then)}, <span id="all-${i}">${formatDistance(metersInAll(o))}</span> in all` } : card);
  }).join('');
  // What waits: a short line each, its mark, what and where it is, and how far. What is there is told when you get there.
  const lines = n.options.map((o, i) => (o.waiting ? `<li data-way="${i}">${optionMark('waiting', o.no)}<span>${esc([placeLabel(o), o.name].join(', '))}</span><span class="at" id="dist-${i}">${formatDistance(o.dist)}</span></li>` : '')).join('');
  // With no destination there is a direction instead, and what the player set out to do. It names no place, because there is none to get to.
  const goal = goalOfTheWalk(v.session, v.story);
  const there = n.options.some((o) => o.thing === DEST || o.thing === STOP) ? '' : n.loose
    ? `${directionCard({ turn: turnFor(n.loose, n.heading), north: northFor(n.heading), way: headWay(n.loose), ...(goal ? { goal: goal.goal, icon: icon(goal.arc, 'small') } : {}) })}${v.session.round === 1 ? `<p class="any-way">${beginLine(v.settings.pace)}</p>` : ''}`
    : '<p class="walk-note">Go in any direction.</p>';
  // The map is right under the cards, so that it is on the screen without scrolling; what there is to read comes under it.
  return `${top}
${there}${ways}
<div id="tilt-slot" hidden></div>
${busyNote(n)}${lines ? `<ol class="options">${lines}</ol>\n` : ''}${n.seen ? `<div class="seen" id="seen" data-seen="${esc(n.seen.key)}">${paras(n.seen.text)}</div>` : ''}
${opening(v)}
${stillReading(v)}
${bottomBar(n.headingFrom === 'compass' || !v.canCompass ? '' : '<button data-act="compass">Turn on compass</button>')}`;
}

// A storylet's own drawing when it has one, else its story's.
const storyIcon = (v, key, cls) => { const b = beatOf(v.story, key); return icon(b.icon ? b : storyOf(v.story, key), cls); };

// What became of the goal you had, in the goal's own words. Nothing written: nothing shown.
const goalOutcome = (v, when = () => true) => {
  const x = listGoals(v.session, v.story).log.at(-1);
  return x && x.said && x.round === v.session.round && when(x) ? `<p class="meta" id="outcome">${esc(x.said)}</p>\n` : '';
};

export const screens = {
  landing() {
    return `<div class="landing">
${landingPicture()}
<h1 class="name">${logo()}</h1>
</div>
${bottomBar('<button class="primary big-button" data-act="enter">Start</button>', '<button class="link" data-act="credits">Credits</button>')}`;
  },

  // Something new, close by, on the whole screen: its drawing, where it is, what can be seen, how to get there, and what the player can do.
  // They answer by walking.
  sighting(v) {
    const s = v.session.sighting, n = v.nav || { options: [] };
    const i = n.options.findIndex((o) => o.thing === s.thing), o = n.options[i];
    return `${header(v, { inGame: true })}
${busyNote(n)}<section class="sighting" id="sighting" data-way="${i}"><span class="drawing">${storyIcon(v, s.thing, 'small')}</span>
<p class="where">${esc(sayWhere(s))}</p><div class="told">${paras(s.text)}</div>
<div class="to-do">${o ? dial(turnFor(o, n.heading), northFor(n.heading)) : ''}<p>${s.turn && n.pos ? `<span class="num" id="to-turn">${formatDistance(distanceMeters(n.pos, s.turn))}</span>` : ''}${esc(sayChoice(s))}</p></div></section>${stillReading(v)}`;
  },

  // Everything the player can look up. A part with nothing in it is left out.
  menu(v) {
    const m = fillTheMenu(v.session, v.story);
    const part = (id, title, html) => (html ? `<section id="${id}"><h2>${title}</h2>${html}</section>\n` : '');
    return `${header(v)}
<h1>Menu</h1>
${part('carry', 'What you carry', m.carrying.length && `<ul class="things">${m.carrying.map((t) => `<li class="thing found" data-thing="${esc(t.id)}">${icon(t)}<span class="label"><strong>${esc(t.name)}</strong><span class="small">${esc(t.text)}</span></span></li>`).join('')}</ul>`)}${
  part('happened', 'What has happened', m.happened.length && `<ol class="stops">${m.happened.map((h) => stop(h.kind, h.text, h.where, { n: h.n })).join('')}</ol>`)}${
  part('headed', 'Where you are headed', m.goal && paras(m.goal))}${
  part('script', 'Script', m.script.length && scriptHtml(m.script))}${bottomBar(backButton('backFromMenu'), v.session && v.session.phase !== 'ended' ? `<button data-act="endWalk">${v.session.mode === 'run' ? 'End the walk' : 'Stop lifting'}</button>` : '')}`;
  },

  home(v) {
    const s = v.saved;
    return `${header(v)}
<h1 class="name">${logo()}</h1>
${bottomBar('<button class="primary" data-act="runSetup">Run</button>', '<button data-act="workoutSetup">Lift</button>', s ? `<button class="link" data-act="resume">${s.mode === 'run' ? 'Continue your walk' : 'Continue lifting'}</button>` : '')}`;
  },

  // Setting up a run, one thing to a screen (52). First the location.
  stepLocation(v) {
    const asking = v.gps.status === 'asking', said = asking || ['unavailable', 'timeout'].includes(v.gps.status) ? LOCATION_WORDS[v.gps.status] : '';
    return `${header(v)}
<h1>Location</h1>
${said ? `<p id="asking">${esc(said)}</p>\n` : ''}${bottomBar(`<button class="primary" data-act="useLocation"${asking ? ' disabled' : ''}>Share my location</button>`, '<button data-act="notNow">Not now</button>', backButton('home'))}`;
  },

  // Then the route: the places to walk to, in order. A location that was asked for and did not come is said here.
  stepRoute(v) {
    const why = v.noLocation && LOCATION_WORDS[v.noLocation];
    const how = why ? locationSteps(v.noLocation, v.browser) : [];
    return `${header(v)}
<h1>${v.shared ? 'Where to?' : 'Start where?'}</h1>
${why ? `<div id="no-location"><p>${esc(why)}</p>${how.length ? `<ol>${how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}</div>\n` : ''}<div class="find">${routeBlock(v)}</div>
${routeBar(v)}`;
  },

  // Then the pace, the one thing that stays optional: today's choice is already picked.
  stepPace(v) {
    const st = v.settings;
    return `${header(v)}
<h1>Pace</h1>
${PACES.map((p, i) => pickOne({ name: 'pace', set: 'pace', value: p.speed, checked: st.pace === p.speed, title: p.label, note: paceText(p.speed), level: i + 1, of: PACES.length })).join('')}
${bottomBar('<button class="primary" data-act="beginRun">Begin</button>', backButton('toAddress'))}`;
  },

  // A destination, by tapping it.
  pickMap(v) { return `${header(v, { settings: false })}\n${pickMapHtml(!!(v.shared === false || (v.gps && v.gps.pos)), v.shared === false && !(v.trip && v.trip.places && v.trip.places.length))}`; },

  settings(v) { return `${header(v, { settings: false })}\n${settingsHtml(v)}`; },

  credits(v) { return `${header(v, { settings: false })}\n${creditsHtml(v.build, v.story, v.tmp && v.tmp.ericFirst, !!v.reader)}`; },

  workoutSetup(v) {
    const st = v.settings;
    return `${header(v)}
<h1>Lift</h1>
<h2>Players</h2>
<ul class="lines">${st.setupPlayers.map((n, i) => `<li>${esc(n)} <button class="link" data-act="removeSetupPlayer" data-i="${i}">remove</button></li>`).join('')}</ul>
${st.setupPlayers.length < MAX_PLAYERS ? `<div class="row"><input type="text" id="newname" placeholder="A name" aria-label="Player name" maxlength="20"><button data-act="addSetupPlayer">Add</button></div>` : ''}
<h2>Dumbbells</h2>
<span class="pick-from"><select data-set="dumbbells" aria-label="Number of dumbbells">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${st.dumbbells === n ? 'selected' : ''}>${n}</option>`).join('')}</select></span>${st.dumbbells < st.setupPlayers.length ? '\n<p class="small">Fewer dumbbells than players: take turns, and copy the move without weight while you wait.</p>' : ''}
${bottomBar(`<button class="primary" data-act="beginWorkout" ${st.setupPlayers.length ? '' : 'disabled'}>Begin</button>`, backButton('home'))}`;
  },

  // Choosing is walking: the destination, and each place whose hook has been told. Where there is nothing to walk to (lifting) the page never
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
${s.players.map((p) => `<div class="who"><span class="name">${esc(p.name)}</span><span class="levels">${SET_SAID.map(([l, said]) => `<button data-act="report" data-player="${p.id}" data-level="${l}" aria-pressed="${reports[p.id] === l}">${said}</button>`).join('')}</span></div>`).join('')}
${s.players.length < MAX_PLAYERS ? `<p><button class="link" data-act="addPlayerPrompt">Add a player</button></p>${v.tmp.addingPlayer ? addPlayerForm() : ''}` : ''}
${linesSaid(v.tmp.effort)}
${bottomBar(all ? '<button class="primary" data-act="doneReport">Go on with the story</button>' : '')}`;
  },

  found(v) {
    const s = v.session;
    const f = s.last;
    return `${header(v, { inGame: true })}
<h1${f.closes ? ' data-closed="true"' : ''}>${storyIcon(v, f.key, 'inline')}${esc(f.storyName)}</h1>
${goalOutcome(v)}${paras(f.text)}${f.more ? paras(f.more) : ''}
${bottomBar('<button class="primary" data-act="moveOn">Continue</button>')}`;
  },

  ended(v) {
    const s = v.session;
    const e = s.ending;
    const here = v.tmp && v.tmp.arrivedLine ? `<p class="meta" id="arrived">${esc(v.tmp.arrivedLine)}</p>` : '';
    const closed = closedStories(s, v.story).map((id) => v.story.stories.find((x) => x.id === id));
    return `${header(v)}
<h1>${esc(e.name)}</h1>
${goalOutcome(v, (x) => x.why === 'ended')}${here}${e.before ? `<div id="unfinished">${paras(e.before)}</div>` : ''}${paras(e.text)}
${closed.length ? `${roadLine()}<ul class="things">${closed.map((x) => `<li class="thing found">${icon(x)}<span class="label"><strong>${esc(x.name)}</strong></span></li>`).join('')}</ul>` : ''}
${stillReading(v)}
${bottomBar('<button class="primary" data-act="again">Again</button>')}`;
  },
};

// The routes walked before that fit what is typed and the route so far. v.past: what the phone keeps of them.
export const againFor = (v) => suggest(readRoutes(v.past), { ...routeOf(v), query: v.trip && v.trip.query });
const againLine = (c, i) => `<li class="again"><button class="link" data-act="pickAgain" data-i="${i}"><span class="marks" aria-hidden="true">${'<i></i>'.repeat(c.places.length)}</span><span class="words">${esc(c.places.map((p) => p.name.split(',')[0]).join(', '))}</span></button></li>`;
// What shows under the field: those routes, then the search's results, or one line that says where it stands.
export const foundHtml = (t, again = []) => again.map(againLine).join('') + ((t.results || []).map((r, i) => `<li><button class="link" data-act="pickDest" data-i="${i}">${esc(r.name)}</button></li>`).join('') || (t.note ? `<li class="note">${esc(t.note)}</li>` : ''));

// The route: { places: [{ name, lat, lon }], loop, query, results, note }. With the location the walk starts where you are, and with no
// places it is a loop from there; without it, at the first place.
const routeOf = (v) => ({ places: [], loop: true, ...v.trip, shared: !!v.shared, here: v.gps && v.gps.pos });
const HANDLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7H20M4 12H20M4 17H20"/></svg>';
function routeBlock(v) {
  const r = routeOf(v), loop = loopNow(r), places = marked(r);
  const rows = places.map((p, i) => stop(p.kind, p.name, '', { n: p.n, row: i, more: ` <button class="link" data-act="removePlace" data-i="${i}">Remove</button><button class="drag" data-drag="${i}" aria-label="Move ${esc(p.name)}, ${i + 1} of ${places.length}. Up and down arrow keys move it.">${HANDLE}</button>` }));
  // A loop ends where it began.
  if (loop && places.length > (r.shared ? 0 : 1)) rows.push(stop('dest', r.shared ? 'Back where you started' : `Back to ${places[0].name}`, ''));
  const list = rows.length ? `<ol class="stops to-places">${rows.join('')}</ol>\n` : '';
  const field = r.places.length >= MOST_PLACES ? `<p>${MOST_PLACES} places is the most.</p>` : `<input type="search" id="to-q" aria-label="Address" placeholder="Place, street or address" value="${esc(r.query || '')}" autocomplete="off">
<ul class="lines" id="to-list">${foundHtml(r, againFor(v))}</ul>
<p><button class="link" data-act="pickMap">Choose on the map</button></p>`;
  const wrong = wrongWords(r);
  return `${list}${field}${wrong ? `\n<p id="cannot-go">${esc(wrong)}</p>` : ''}`;
}
// One line about the leg that cannot be walked.
function wrongWords(r) {
  if (!r.shared && !r.places.length) return 'Add a place to start from.';
  const t = routeTrouble(routeLegs({ ...r, loop: loopNow(r) }));
  if (!t) return '';
  const { from, to } = t.leg;
  if (t.why === 'far') return `Too far to walk from ${from.name ?? 'here'} ${to.home ? 'back ' : ''}to ${to.name}.`;
  return from.name == null ? `You are already at ${to.name}.` : `${from.name} and ${to.name} are too close together.`;
}
// The route as it stands is the solid button; the other kind of walk and Best order are under it.
function routeBar(v) {
  const r = routeOf(v), loop = loopNow(r), can = r.shared || r.places.length > 0;
  const words = (asLoop) => {
    const legs = routeLegs({ ...r, loop: asLoop }), word = asLoop ? 'Loop' : 'One way';
    return legs.length ? `${word}, ${formatDistance(meters(legs))}` : r.shared && r.places.length ? word : `${word} from here`;
  };
  const go = (asLoop, cls = '') => `<button${cls} data-act="goRoute" data-loop="${asLoop ? 1 : 0}"${cls && (!can || routeTrouble(routeLegs({ ...r, loop: asLoop }))) ? ' disabled' : ''}>${words(asLoop)}</button>`;
  return bottomBar(go(loop, ' class="primary"'), canOneWay(r) ? go(!loop) : '', orderCanMatter(r) && (!r.shared || r.here) ? '<button data-act="bestOrder">Best order</button>' : '', backButton('runSetup'));
}

const addPlayerForm = () => `<div class="row"><input type="text" id="newname" placeholder="A name" aria-label="Player name" maxlength="20"><button data-act="addPlayer">Add</button></div>`;

// What has been said in the set. Each line is added under the last, and they stay while you answer for the set.
const linesSaid = (e) => `<div class="say" id="lines">${((e && e.said) || []).map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;

function workoutEffort(v, e, b) {
  const ex = e.ex;
  const s = v.session;
  const names = (ids) => ids.map((id) => esc(s.players.find((p) => p.id === id).name)).join(', ');
  const turn = e.turns[e.turn];
  const shared = e.turns.length > 1;
  return `${header(v, { inGame: true })}
${e.started || e.between ? '' : opening(v)}<h1>${esc(ex.name)}</h1>
<p>${esc(v.tmp.effort.glimpse || b.glimpse)}</p>
<p><strong>Do this:</strong> ${esc(ex.doText)}</p>
<p><strong>Or swap in:</strong> ${esc(ex.swap)}</p>
<p class="meta">Everyone, ${ex.seconds} seconds.${shared ? ` ${e.turns.length} turns.` : ''}</p>
${shared ? `<p class="meta" id="turn">Turn ${e.turn + 1} of ${e.turns.length}: ${names(turn.holders)} hold${turn.holders.length === 1 ? 's' : ''} the weights. ${turn.mirrors.length ? `${names(turn.mirrors)} copy the move with no weight.` : ''}</p>` : ''}
${e.started ? `
<div class="big" id="clock">${mmss(e.remaining)}</div>
${steps(10 - Math.ceil((e.remaining / ex.seconds) * 10), 10, { id: 'set-done' })}
${linesSaid(e)}
${bottomBar('<button class="primary" data-act="setDone">Set done</button>')}` : e.between ? `
<p class="say">Pass the weights.</p>
${linesSaid(e)}
${bottomBar(`<button class="primary" data-act="startEffort">Start turn ${e.turn + 1}</button>`)}` : `
${bottomBar('<button class="primary" data-act="startEffort">Start</button>')}`}`;
}

export { planTurns };
