import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';
import { tinyStory } from '../engine/05-a-tiny-story.fixture.js';
import { startSession, begin, chooseLead, finishEffort, nextRound, finishStory } from '../engine/30-play-the-session.js';
import { screens } from './50-draw-the-screens.js';
import { esc, kindPicture } from './48-draw-the-parts.js';
import { GAME_NAME } from './05-name-the-game.js';
import { LOCATION_WORDS } from './30-feel-the-pace.js';

const story = tinyStory();
const base = { story, settings: { pace: 2.2, dumbbells: 2, setupPlayers: ['Player 1'] }, tmp: {}, gps: { status: 'idle', speed: null, at: 0 }, saved: null, muted: false };
const played = (keys, mode = 'run') => {
  let s = begin(startSession(story, { mode, players: mode === 'workout' ? ['A'] : [] }), story);
  keys.forEach((k, i) => { s = finishEffort(chooseLead(s, k, 'place'), story, ['success', 'slip', 'fail'][i % 3]); if (i < keys.length - 1) s = nextRound(s, story); });
  return s;
};
const count = (html, re) => (html.match(re) || []).length;
const words = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');

const hub = tinyHub();
const inHub = (...keys) => {
  let s = begin(startSession(hub, { mode: 'run', now: 0 }), hub);
  keys.forEach((k, i) => { s = finishEffort(chooseLead({ ...s, offer: [k] }, k, 'place'), hub, 'success', { place: 'food', where: `Place ${k}`, now: 60000 * (i + 1) }); if (i < keys.length - 1) s = nextRound(s, hub); });
  return s;
};
test('a Sighting has the whole screen: where, what is seen, how far, and what to do; nothing to press but the menu and the settings', () => {
  const seen = { thing: 'hub/1', kind: 'corner', name: 'Elm <Street> & Pine Street', lat: 40.7312, lon: -73.9965, side: 'right', turn: { lat: 40.7312, lon: -73.9973, bearing: 90, name: 'Elm Street' }, angle: 80, from: 90, text: 'A goose is in line.\n\nIt has a ticket.', says: 'Title', chosen: false };
  const s = { ...inHub(), sighting: seen }, nav = { phase: 'ready', pos: { lat: 40.7308, lon: -73.9973 }, heading: 0, headingFrom: 'walk', options: [{ thing: '@destination', kind: 'other', name: 'Far', dist: 900, bearing: 10 }, { ...seen, dist: 80, bearing: 80 }] };
  const draw = (more = {}) => screens.sighting({ ...base, story: hub, session: s, nav, ...more }), html = draw(), t = words(html);
  assert.match(t, /On your right, at the corner of Elm &lt;Street&gt; &amp; Pine Street/);
  assert.ok(t.includes('A goose is in line.') && t.includes('It has a ticket.') && !t.includes('Title') && !t.includes('Far'));
  assert.match(t, /Turn right on Elm Street to go there, or keep going\./);
  assert.match(html, /data-way="1"[\s\S]*id="to-turn">\d+ ft</, 'how far it is to the turn changes while walking');
  assert.deepEqual([...html.matchAll(/data-act="(\w+)"/g)].map((m) => m[1]).sort(), ['menu', 'settings']);
  assert.match(words(draw({ nav: null })), /Turn right on Elm Street to go there/, 'after a reload, before the phone has said where it is');
});
test('the menu holds what you carry, what has happened with its place, where you are headed and the script', () => {
  const st = { ...hub, goals: [{ id: 'g', kind: 'food', short: 's', line: 'Find some lunch.' }] };
  const html = screens.menu({ ...base, story: st, session: { ...inHub('hub/1', 'hub/2'), goals: { current: 'g', log: [] } } });
  assert.deepEqual([...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), ['What you carry', 'What has happened', 'Where you are headed', 'Script']);
  assert.ok(html.includes('A can of soup') && html.includes('It is warm.') && html.includes(hub.things[0].icon));
  assert.match(html, /<span class="at">Place hub\/1<\/span>Recap hub 1\.[\s\S]*Recap hub 2\./);
  assert.match(html, /Find some lunch\./);
  const script = html.slice(html.indexOf('id="script"'));
  assert.match(script, /<h3><span>Place hub\/2<\/span><span>\d+:\d\d<\/span><\/h3><p class="title">/);
  assert.match(script, /<div class="speech"><h4>[^<]+<\/h4><p>[^"<]+<\/p><p class="aside">[^(<]+<\/p>/);
  assert.doesNotMatch(script, /fade in|cut to|\b(ext|int)\./i, 'no terms from a film page');
  assert.match(script, /<div class="cover"><[\s\S]*?<p>\w+ \d+, \d{4}<\/p><\/div><div class="take">/, 'the cover has the name and the date');
  const words = (t) => t.replace(/<h4>.*?<\/h4>|<[^>]+>/g, ' ').replace(/&\w+;|&#39;/g, ' ').toLowerCase().match(/[a-z0-9]+/g).join(' ');
  for (const k of [1, 2]) for (const x of hub.stories[0].beats[k - 1].scene.split('\n\n')) assert.ok(words(script).includes(words(esc(x))), x);
});
test('a part of the menu with nothing in it is left out, and nothing else is in it', () => {
  const empty = screens.menu({ ...base, story: hub, session: begin(startSession(hub, { mode: 'run' }), hub) });
  assert.deepEqual([...empty.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), ['Script'], 'the opening has been read');
  assert.deepEqual(acts(empty), ['backFromMenu', 'endWalk', 'settings']);
  assert.doesNotMatch(screens.menu({ ...base, session: null }), /<h2>/);
  const html = screens.menu({ ...base, story: hub, session: inHub('hub/1') });
  assert.doesNotMatch(html, /data-person|parts so far|Goals|What I have|So far/);
  assert.doesNotMatch(html, /\bAnn\b/, 'her name has not been learned');
});

test('the landing screen is the name, a drawing, one button, and a small link to the credits under it', () => {
  const html = screens.landing(base);
  assert.equal(count(html, /<h1/g), 1);
  assert.match(html, new RegExp(`<h1 class="name"><svg class="logo"[^>]*aria-label="${GAME_NAME}"[^>]*>(<g[^>]*>(<path[^>]*>)+</g>)+</svg></h1>`), "the name, drawn");
  assert.match(html, /<svg[^>]*viewBox/);
  assert.equal(count(html, /<button/g), 2);
  assert.match(html, /data-act="enter">Start<[\s\S]*class="link" data-act="credits">Credits</, 'both in the bottom bar');
  assert.doesNotMatch(html, /<p>/);
});

// Copy that tells the player what the game is, what is about to happen, or how it works.
const EXPLAINING = /surreal|written in advance|made up while you play|you earn|find out what|each way leads|each move leads|every pair|combine|what you know so far|the result depends|each round you|hold it well|ease off and|leads to:|is about to/i;

test('no screen explains the game: home, setups, choosing, finding, lifting, the end', () => {
  const s = played(['one/1']);
  const w = played(['one/1'], 'workout');
  const pages = {
    home: screens.home(base),
    stepRoute: screens.stepRoute(base),
    stepPace: screens.stepPace(base),
    workoutSetup: screens.workoutSetup(base),
    choose: screens.choose({ ...base, session: begin(startSession(story, { mode: 'run' }), story) }),
    chooseLift: screens.choose({ ...base, session: begin(startSession(story, { mode: 'workout', players: ['A'] }), story) }),
    found: screens.found({ ...base, session: s }),
    foundLift: screens.found({ ...base, session: w }),
    menu: screens.menu({ ...base, session: s }),
    ended: screens.ended({ ...base, session: finishStory(s, story) }),
  };
  for (const [name, html] of Object.entries(pages)) assert.doesNotMatch(words(html), EXPLAINING, name);
  assert.equal(screens.combine, undefined, 'no combining screen');
});

test('a beat found shows the story name and the text, never a level word; the last beat of a story says it closed, without explaining', () => {
  const html = screens.found({ ...base, session: played(['one/1']) });
  assert.ok(html.includes('One') && html.includes('scene one/1'));
  assert.doesNotMatch(words(html), /\b(success|slip|fail)\b/);
  assert.doesNotMatch(html, /data-closed/);
  const end = screens.found({ ...base, session: played(['one/1', 'one/2', 'one/3']) });
  assert.match(end, /data-closed="true"/);
});

test('the page title and the header both come from the one name constant', () => {
  assert.match(screens.home(base), new RegExp(`<h1 class="name"><svg class="logo"[^>]*aria-label="${GAME_NAME}"`));
  assert.ok(!screens.home(base).includes(`<span>${GAME_NAME}</span>`), 'the name is not repeated in the bar');
  const root = fileURLToPath(new URL('..', import.meta.url));
  assert.match(readFileSync(join(root, 'ui/index.html'), 'utf8'), /<title>\{\{GAME_NAME\}\}<\/title>/);
});

test('the name is written in exactly one line of code in the whole project', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const hits = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      if (f === 'node_modules' || f === 'dist' || f.startsWith('.')) continue;
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|html|css|json)$/.test(f) && !/\.test\.js$/.test(f)) {
        readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (l.includes(GAME_NAME)) hits.push(`${relative(root, p)}:${i + 1}`); });
      }
    }
  };
  walk(root);
  assert.deepEqual(hits, ['ui/05-name-the-game.js:2']);
});

const barOf = (html) => (html.match(/<div class="bottom-bar">([\s\S]*)<\/div>\s*$/) || [, ''])[1];
const barActs = (html) => [...barOf(html).matchAll(/data-act="(\w+)"/g)].map((m) => m[1]);

test('the first step asks for the location: share it or not, and it says so while the phone is asking', () => {
  const html = screens.stepLocation(base);
  assert.deepEqual(barActs(html), ['useLocation', 'notNow', 'home']);
  assert.match(html, /class="primary" data-act="useLocation">Share my location</);
  assert.match(html, />Not now</);
  const asking = screens.stepLocation({ ...base, gps: { status: 'asking', speed: null, at: 0 } });
  assert.ok(asking.includes(LOCATION_WORDS.asking));
  assert.match(asking, /data-act="useLocation" disabled/);
  assert.match(asking, /data-act="notNow"/, 'never a dead end');
  // A phone that has not found itself yet goes on looking: the page says so, and both buttons can be tapped.
  for (const status of ['unavailable', 'timeout']) {
    const looking = screens.stepLocation({ ...base, gps: { status, speed: null, at: 0 } });
    assert.ok(looking.includes(LOCATION_WORDS[status]), status);
    assert.doesNotMatch(looking, /disabled/, status);
    assert.deepEqual(barActs(looking), ['useLocation', 'notNow', 'home']);
  }
});

test('a location that was refused or failed is said on the next step, with how to turn it on, and nothing is lost', () => {
  for (const status of ['declined', 'blocked', 'unavailable', 'timeout', 'insecure', 'unsupported']) {
    const html = screens.stepRoute({ ...base, shared: false, noLocation: status, browser: 'safari' });
    assert.ok(html.includes(esc(LOCATION_WORDS[status])), status);
    assert.doesNotMatch(html, /practice|Stretch|refused|Use my location/i, status);
  }
  assert.match(screens.stepRoute({ ...base, noLocation: 'blocked', browser: 'safari' }), /id="no-location">[\s\S]*<ol>[\s\S]*Location Services[\s\S]*Share my location/);
  assert.doesNotMatch(screens.stepRoute({ ...base, shared: false }), /no-location/, 'Not now says nothing more');
});

test('the last step is the pace, already picked, and Begin', () => {
  const html = screens.stepPace(base);
  assert.match(html, /value="2\.2" checked/);
  assert.deepEqual(barActs(html), ['beginRun', 'toAddress']);
  assert.match(html, /class="primary" data-act="beginRun">Begin</);
});

test('every screen that has buttons puts them in the one bar at the bottom, last on the page, with one solid button at most', () => {
  const s = played(['one/1']);
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  const effort = { ex: story.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: false };
  const pages = {
    landing: base, home: { ...base, saved: { mode: 'run', session: s } }, stepLocation: base, stepRoute: base, stepPace: base, workoutSetup: base, pickMap: base, credits: base, settings: base,
    menu: { ...base, session: s }, effort: { ...base, session: lift, tmp: { effort } }, report: { ...base, session: lift, tmp: { reports: { p1: 'slip' } } }, found: { ...base, session: s },
    ended: { ...base, session: { ...finishStory(s, story), reading: { name: 'One', text: 'Kept.' } } }, choose: { ...base, session: run(), nav: withNowhere(newNav(), 'nomap') },
  };
  for (const [name, v] of Object.entries(pages)) {
    const html = screens[name](v), bar = barOf(html);
    assert.ok(bar, name);
    assert.equal(count(html, /class="bottom-bar"/g), 1, name);
    assert.ok(count(bar, /class="primary[ "]/g) <= 1, name);
    assert.equal(count(html.replace(bar, ''), /class="(primary[ "]|back")/g), 0, `${name}: nothing solid outside the bar`);
  }
  assert.deepEqual(barActs(screens.home(pages.home)), ['runSetup', 'workoutSetup', 'resume']);
  assert.deepEqual(barActs(screens.landing(base)), ['enter', 'credits']);
  assert.deepEqual(barActs(screens.choose({ ...base, session: run(), nav: walking(), canCompass: true })), ['compass']);
  assert.equal(barOf(screens.choose({ ...base, session: run(), nav: walking() })), '', 'nothing to press: no bar');
  assert.match(screens.choose({ ...base, session: run(), nav: walking(), canCompass: true }), /<button data-act="compass">Turn on compass</, 'the quieter button, not underlined words');
});

test('the walking screen has one map, under the ways, with a destination or a direction', () => {
  const loose = { word: 'east', bearing: 90, dist: 700, ...here };
  for (const nav of [walking(), { ...walking(), options: [], loose }]) {
    const html = screens.choose({ ...base, session: run(), nav });
    assert.match(html, /place-card[\s\S]*<div id="tilt-slot" hidden><\/div>/);
    assert.equal(count(html, /tilt-slot/g), 1);
    assert.doesNotMatch(html, /mini-map/);
  }
  assert.doesNotMatch(screens.choose({ ...base, session: run(), nav: newNav() }), /tilt-slot/);
});

// ---- walking screens ----
import { newNav, withOptions, withHeading, withNowhere, step } from '../navigation/60-follow-the-walk.js';
const run = () => begin(startSession(story, { mode: 'run' }), story);
const opt = (k) => k;
const here = { lat: 40.7308, lon: -73.9973 };
const opts = [
  { thing: 'one/1', kind: 'green', name: 'Union Square Park', lat: 40.7359, lon: -73.9911, fit: true },
  { thing: 'two/1', kind: 'transit', name: '8th Street–New York University', lat: 40.7305, lon: -73.9923, fit: true },
  { thing: 'three/1', kind: 'corner', name: '5th Avenue & East 9th Street', lat: 40.7335, lon: -73.9945, fit: false },
];
const walking = (extra = {}) => ({ ...withOptions(step(newNav(), { ...here, t: 0, accuracy: 5 }, { pace: 2 }).nav, opts), ...extra });

test('walking, the screen shows each place with its arrow and distance, and no choice buttons', () => {
  const html = screens.choose({ ...base, session: run(), nav: walking(), canCompass: true });
  assert.equal(count(html, /data-way="/g), 3);
  assert.equal(count(html, /class="arrow"/g), 3);
  assert.match(html, /id="dist-0">[\d,]+(\.\d)? (ft|mi)</);
  assert.ok(html.includes('Union Square Park') && html.includes('Subway') && html.includes('Park'));
  assert.doesNotMatch(html, /data-act="pick"/);
  assert.doesNotMatch(html, /Each way leads to something different|Round \d/);
});

test('a walk with no destination starts with a loose direction and nothing else; with a destination, with only that', () => {
  const loose = { name: 'Elm Pond', kind: 'water', bearing: 90, dist: 700, word: 'east', ...here };
  const html = screens.choose({ ...base, session: run(), nav: { ...walking(), options: [], loose } });
  assert.equal(count(html, /data-way="/g), 1);
  assert.match(html, /data-way="loose"[\s\S]*>Head east<[\s\S]*Go ahead and begin your jog\./);
  assert.doesNotMatch(html, /Elm Pond|how-far/, 'a direction names no place');
  const st = { ...hub, openings: [{ id: 'mine', opens: ['hub'], goal: 'Find <Ann>', unfinished: 'You did not find Ann.' }] }, set = { ...inHub(), opener: 'mine' };
  assert.match(screens.choose({ ...base, story: st, session: set, nav: { ...walking(), options: [], loose } }), /Find &lt;Ann&gt;[\s\S]*id="dist-loose">Head east</, 'what they set out to do is the headline');
  assert.match(screens.ended({ ...base, story: st, session: finishStory(set, st) }), /id="unfinished"><p>You did not find Ann\.</);
  for (const [pace, word] of [[1.4, 'walk'], [3, 'run']]) assert.match(screens.choose({ ...base, settings: { ...base.settings, pace }, session: run(), nav: { ...walking(), options: [], loose } }), new RegExp(`begin your ${word}\\.`));
  assert.doesNotMatch(screens.choose({ ...base, session: { ...run(), round: 2 }, nav: { ...walking(), options: [], loose } }), /begin your/, 'only at the start');
  assert.match(screens.choose({ ...base, session: run(), nav: { ...walking(), options: [] } }), /Go in any direction\./);
  const dest = { thing: '@destination', kind: 'dest', name: 'Home', lat: 40.74, lon: -73.99, dist: 900, bearing: 10, from: 900 };
  const there = screens.choose({ ...base, session: run(), nav: { ...walking(), options: [dest], loose } });
  assert.equal(count(there, /data-way="/g), 1);
  assert.doesNotMatch(there, /Elm Pond|begin your|places/);
});

test('the arrow points at the bearing, and turns with the compass', () => {
  const nav = walking();
  const b = (((nav.options[0].bearing + 540) % 360) - 180).toFixed(1);
  assert.match(screens.choose({ ...base, session: run(), nav }), new RegExp(`data-north="0\\.0" data-turn="${b}"`), 'no heading yet: north is up');
  const turned = (((nav.options[0].bearing - 90 + 540) % 360) - 180).toFixed(1);
  assert.match(screens.choose({ ...base, session: run(), nav: withHeading(nav, 90, 'compass') }), new RegExp(`data-north="-90\\.0" data-turn="${turned}"`), 'the arrow is as the phone is held');
});

test('what leaves the phone and the build id are on the credits page, not on the screens; the walking screen says so before there is a compass', () => {
  const html = screens.choose({ ...base, session: run(), nav: walking(), canCompass: true });
  assert.doesNotMatch(html, /OpenStreetMap|GPL|Build |Nothing leaves/);
  assert.doesNotMatch(screens.home(base), /OpenStreetMap|GPL|Build |Nothing leaves/);
  const about = screens.credits({ ...base, build: '42f4ed3' });
  assert.match(about, /Build 42f4ed3\./);
  assert.match(about, /address you type/, 'it says what leaves the phone');
  assert.match(about, /roughly where you are, to about 10 km[\s\S]*US Census Bureau’s lookup/);
  assert.doesNotMatch(readFileSync(new URL('./index.html', import.meta.url), 'utf8'), /About this game/);
  assert.doesNotMatch(html, /Arrows point north/);
  assert.match(html, /data-act="compass"/);
});

test('before the first reading, with no map, and with no location each say so plainly and offer Try again and Back', () => {
  assert.match(screens.choose({ ...base, session: run(), nav: newNav() }), /Finding your location\./);
  assert.match(screens.choose({ ...base, session: run(), nav: { ...newNav(), pos: { lat: 46.2, lon: -114.2 } } }), /Loading the map around you\./);
  for (const why of ['nomap', 'nogps']) {
    const html = screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), why) });
    assert.match(html, /data-act="tryAgain">Try again</, why);
    assert.match(html, /data-act="home">Back</, why);
    assert.doesNotMatch(html, /practice|newPlaces/i, why);
  }
  assert.match(screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), 'nomap') }), /The map for this area did not load/);
});

// A walk is played by moving: the only buttons on its screens are system controls.
const acts = (html) => [...new Set([...html.matchAll(/data-act="(\w+)"/g)].map((m) => m[1]))].sort();
test('the opening is told over the first thing there is to do, and stays until the first scene', () => {
  const s = run(), nav = walking(), begins = /<p>It begins\.<\/p>/;
  assert.equal(screens.opening, undefined, 'no screen of its own, with nothing on it to do');
  const loose = { ...nav, options: [], loose: { word: 'north', bearing: 0, name: 'the park', kind: 'green' } };
  assert.match(screens.choose({ ...base, session: s, nav: loose }), /place-card[\s\S]*Go ahead and begin[\s\S]*<p>It begins\.<\/p>/);
  assert.match(screens.choose({ ...base, session: s, nav: { ...nav, phase: 'finding', pos: null } }), begins);
  assert.match(screens.choose({ ...base, session: s, nav }), begins, 'a storylet coming up takes nothing away');
  assert.doesNotMatch(screens.choose({ ...base, session: { ...s, round: 2 }, nav: loose }), begins);
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  const effort = { ex: story.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: false };
  assert.match(screens.effort({ ...base, session: lift, tmp: { effort } }), /<p>It begins\.<\/p><h1>[\s\S]*data-act="startEffort"/);
  assert.doesNotMatch(screens.effort({ ...base, session: lift, tmp: { effort: { ...effort, started: true } } }), begins);
});
test('nothing being read goes away by itself: a scene waits for Continue, and one you walk away from stays under the arrows', () => {
  assert.match(screens.found({ ...base, session: played(['one/1']) }), /<button class="primary" data-act="moveOn">Continue</);
  const reading = { name: 'One', text: 'The first part.\n\nThe <second> part.' };
  const html = screens.choose({ ...base, session: { ...run(), round: 2, reading }, nav: walking() });
  assert.match(html, /place-card[\s\S]*id="still-reading"><h2>One<\/h2><p>The first part\.<\/p><p>The &lt;second&gt; part\.<\/p>/);
  assert.doesNotMatch(screens.choose({ ...base, session: run(), nav: walking() }), /still-reading/);
  const s = { ...inHub(), reading }, sighting = { thing: 'hub/1', side: 'left', angle: 60, course: 0, from: 80, label: 'Cafe', name: 'Joe', text: 'A dog.' };
  assert.match(screens.sighting({ ...base, story: hub, session: { ...s, sighting }, nav: walking() }), /to-do[\s\S]*id="still-reading"/, 'nor does something new');
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  const effort = { ex: story.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: true, said: ['Line one.', 'Line two.'] };
  for (const name of ['effort', 'report']) assert.match(screens[name]({ ...base, session: lift, tmp: { effort } }), /id="lines"><p>Line one\.<\/p><p>Line two\.<\/p>/, name);
  // No clock moves the game to another screen, apart from the end of a set.
  const game = readFileSync(new URL('./60-start-the-game.js', import.meta.url), 'utf8');
  for (const [, body] of game.matchAll(/setInterval\(\(\) => \{([\s\S]*?)\n\}, \d+\)/g)) assert.doesNotMatch(body, /moveOn\(|go\(|endStory\(/);
});
test('the walking and scene screens have no play buttons', () => {
  assert.deepEqual(acts(screens.choose({ ...base, session: run(), nav: walking(), canCompass: true })), ['compass', 'menu', 'settings']);
  assert.deepEqual(acts(screens.found({ ...base, session: played(['one/1']) })), ['menu', 'moveOn', 'settings'], 'Continue, for somebody standing still');
  assert.deepEqual(acts(screens.found({ ...base, session: played(['one/1'], 'workout') })), ['menu', 'moveOn', 'settings']);
});

test('ending a walk lives in the menu, once', () => {
  assert.equal(count(screens.menu({ ...base, session: played(['one/1']) }), /data-act="endWalk">End the walk</g), 1);
  assert.match(screens.menu({ ...base, session: played(['one/1'], 'workout') }), /data-act="endWalk">Stop lifting</);
  assert.doesNotMatch(screens.menu({ ...base, session: null }), /endWalk/);
  assert.doesNotMatch(screens.menu({ ...base, session: finishStory(played(['one/1']), story) }), /endWalk/);
});

test('after a set each player says what happened in plain words', () => {
  let s = begin(startSession(story, { mode: 'workout', players: ['A', 'B'] }), story);
  s = chooseLead(s, s.offer[0], 'rank');
  const html = screens.report({ ...base, session: s });
  for (const [level, said] of [['success', 'Did the whole set'], ['slip', 'Did part of it'], ['fail', 'Stopped early']]) assert.equal(count(html, new RegExp(`data-level="${level}" aria-pressed="false">${said}<`, 'g')), 2);
});

// Item 7: no on-screen button picks a story. Choosing is walking to a place (or turning); in practice and lifting the engine puts forward its first beat.
const CHOICE_BUTTON = /data-act="pick"|data-beat=|class="choice"/;
test('no screen has a button that picks a story, in any mode, at any point of a session', () => {
  const run = () => begin(startSession(story, { mode: 'run' }), story);
  const lift = () => begin(startSession(story, { mode: 'workout', players: ['A'] }), story);
  const s = played(['one/1', 'two/1', 'three/1']);
  const views = [
    ['landing', base], ['home', base], ['stepLocation', base], ['stepRoute', base], ['stepPace', base], ['workoutSetup', base],
    ['choose', { ...base, session: run() }], ['choose', { ...base, session: lift() }],
    ['found', { ...base, session: s }], ['menu', { ...base, session: s }],
    ['ended', { ...base, session: finishStory(s, story) }],
  ];
  for (const [name, v] of views) assert.doesNotMatch(screens[name](v), CHOICE_BUTTON, name);
  assert.doesNotMatch(screens.choose({ ...base, session: run() }), /class="primary"|data-act="(startEffort|begin)"/, 'without a walk the choose screen offers nothing to press but its header');
});

test('the source of the screens and the page has no button that picks a story, and no way to go back and pick another', () => {
  for (const f of ['50-draw-the-screens.js', '60-start-the-game.js']) {
    const src = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /data-act="pick"|data-act="backToChoose"|class="choice"/, f);
  }
});

test('the look is two tones: black and electric yellow, and nothing else, in the page and the pictures', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url));
  const css = readFileSync(join(dir, '08-share-the-look.css'), 'utf8') + readFileSync(join(dir, '10-look-brutal.css'), 'utf8');
  const colors = new Set((css.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g) || []).map((c) => c.toLowerCase()));
  assert.deepEqual([...colors].sort(), ['#0a0a0a', '#ffe500']);
  // The one gradient is a mask, not a color: the walking map fades toward the horizon (HOW-IT-LOOKS.md, rule 5).
  const fade = /(-webkit-)?mask-image: linear-gradient\(to top, transparent, var\(--a\) \d+%, var\(--a\) \d+%, transparent \d+%\);/g;
  assert.match(css, /^\.tilt-far \{[^}]*mask-image: linear-gradient\(to top,[^}]*\}$/m);
  assert.doesNotMatch(css.replace(fade, ''), /box-shadow|text-shadow|gradient|opacity/);
  // Only what shows the way is round: the bar that shortens, and the compass, which is drawn.
  const round = [...css.matchAll(/([^{}]+)\{[^{}]*border-radius:\s*[1-9][^{}]*\}/g)].map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim());
  assert.deepEqual(round, ['.how-far', '.how-far i']);
  // HOW-IT-LOOKS.md: no broken lines, no capitals, no frame inside a frame, and bold only for the two numbers read on the move.
  const admin = readFileSync(join(dir, '../backstage/15-look-plain.css'), 'utf8');
  assert.doesNotMatch(css + admin, /dashed|dotted|dasharray|uppercase/);
  assert.deepEqual((css + admin).match(/^.*font-weight: (?!400)[^;]+/gm).map((l) => l.split(' {')[0]), ['.big']);
  const art = readFileSync(join(dir, '45-draw-the-landing.js'), 'utf8');
  assert.doesNotMatch(art, /#[0-9a-f]{3,6}|opacity|rgb/i);
  const svgs = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? svgs(join(d, f)) : f.endsWith('.svg') ? [join(d, f)] : []));
  const all = svgs(join(dir, '../story'));
  assert.ok(all.length >= 12);
  for (const f of all) assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-f]{3,6}|opacity|rgb/i, f);
});

test('the goal for this walk is shown as written; afterwards its own sentence is, or nothing', () => {
  const goals = [{ id: 'a', kind: 'green', short: 'tomorrow', line: 'Grass line.', reached: 'You found the grass.', missed: 'You left the grass alone.' }, { id: 'b', kind: 'water', short: 'the water', line: 'Water line.' }];
  const st = { ...story, goals };
  const s = played(['one/1']);
  const html = (log, extra = {}) => screens.found({ ...base, story: st, session: { ...s, ...extra, goals: { current: null, log } } });
  assert.match(html([{ id: 'a', status: 'met', round: 1 }]), /id="outcome">You found the grass\.</);
  assert.match(html([{ id: 'a', status: 'dropped', round: 1, why: 'elsewhere' }]), /id="outcome">You left the grass alone\.</);
  assert.doesNotMatch(html([{ id: 'b', status: 'dropped', round: 1, why: 'elsewhere' }]), /outcome|instead of|the water/, 'not written: nothing');
  assert.doesNotMatch(html([{ id: 'a', status: 'met', round: 0 }]), /outcome/, 'an older goal is not told again');
  const ended = (why) => screens.ended({ ...base, story: st, session: { ...finishStory(s, story), goals: { current: null, log: [{ id: 'a', status: 'dropped', round: 1, why }] } } });
  assert.match(ended('ended'), /You left the grass alone\./);
  assert.doesNotMatch(ended('elsewhere'), /outcome/, 'that was already said when you arrived');
  const src = readFileSync(new URL('./50-draw-the-screens.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /instead of \$|You reached \$|too late for/, 'no sentence is built from a goal\'s short words');
});

test('every bird is opaque, so nothing drawn behind it shows through, and the opening picture is solid shapes', () => {
  const landing = readFileSync(new URL('./45-draw-the-landing.js', import.meta.url), 'utf8');
  assert.match(landing, /<svg class="landing-art"[^>]*fill="currentColor" stroke="none"/);
  assert.doesNotMatch(landing, /<circle[^>]*r="1[0-9]"/, 'no round head: the runner is never a stick figure');
  // every goose drawn in the game is opaque
  const root = fileURLToPath(new URL('../story/30-follow-the-stories/', import.meta.url));
  const birds = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.svg')).map((f) => readFileSync(join(root, f), 'utf8')).filter((s) => /solid/.test(s));
  for (const b of birds) assert.match(b, /class="soft solid"/);
  assert.match(readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8'), /\.icon \.solid \{ fill: var\(--paper\)/);
});

test('what the game and the admin page both use is written once, in the design library, and each page loads it first', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const library = read('./08-share-the-look.css');
  for (const part of [/--arrow:/, /#0a0a0a/, /#ffe500/, /"Helvetica Neue"/, /\.back::before/, /button\.primary, a\.band\.primary \{/]) {
    assert.match(library, part);
    for (const own of ['./10-look-brutal.css', '../backstage/15-look-plain.css']) assert.doesNotMatch(read(own), part, own);
  }
  for (const page of ['./index.html', '../backstage/index.html']) assert.match(read(page).match(/<link rel="stylesheet" href="([^"]*)"/)[1], /08-share-the-look\.css$/, page);
});

test('every Back is the shared one', () => {
  for (const f of readdirSync(new URL('.', import.meta.url)).filter((x) => x.endsWith('.js') && !x.endsWith('.test.js') && x !== '48-draw-the-parts.js')) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), />Back</, f);
  assert.match(screens.credits(base), /<button class="back" data-act="backFromCredits">Back</);
  assert.match(readFileSync(new URL('../backstage/index.html', import.meta.url), 'utf8'), /<a class="band back"[^>]*>Back to the game</);
});

test('addresses in the destination list are left-aligned and the list has no bullets', () => {
  const css = readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8');
  assert.match(css, /#to-list \.link \{[^}]*text-align: left/);
  assert.match(css, /ul\.lines \{[^}]*list-style: none/);
});

test('the settings are their icon alone, at the end of the bar of every screen, with a name for screen readers', () => {
  const s = played(['one/1']);
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  const effort = { ex: story.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: false };
  const pages = { stepLocation: base, stepRoute: base, stepPace: base, workoutSetup: base, choose: { ...base, session: run(), nav: walking() }, effort: { ...base, session: lift, tmp: { effort } }, report: { ...base, session: lift }, found: { ...base, session: s }, menu: { ...base, session: s }, ended: { ...base, session: finishStory(s, story) } };
  for (const [name, v] of Object.entries(pages)) {
    assert.match(screens[name](v), /data-act="settings" aria-label="Settings"><svg class="settings-sign"[^>]*>(<path[^>]*>)+<\/svg><\/button><\/header>/, name);
  }
  assert.doesNotMatch(screens.landing(base), /data-act="settings"/);
});
test('the menu button is on every game screen, and only there', () => {
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  assert.match(screens.report({ ...base, session: lift }), /data-act="menu"/);
  for (const name of ['home', 'stepLocation', 'stepRoute', 'stepPace', 'workoutSetup']) assert.doesNotMatch(screens[name](base), /data-act="menu"/, name);
});
test('on the lifting report the way on appears once everybody has answered, and nothing disabled looks struck out', () => {
  let s = begin(startSession(story, { mode: 'workout', players: ['A', 'B'] }), story);
  s = chooseLead(s, s.offer[0], 'rank');
  assert.doesNotMatch(screens.report({ ...base, session: s, tmp: { reports: { p1: 'fail' } } }), /doneReport|Go on/);
  assert.match(screens.report({ ...base, session: s, tmp: { reports: { p1: 'fail', p2: 'slip' } } }), /data-act="doneReport">Go on with the story</);
  const css = ['08-share-the-look.css', '10-look-brutal.css'].map((f) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(css, /line-through/);
  assert.match(css, /button\.primary:disabled::after \{ display: none/, 'a button that leads nowhere yet has no arrow');
});
test('a storylet in the new format shows its scene, then "more" under it once told; lifting shows the glimpse first', () => {
  const s = inHub('hub/1');
  assert.ok(screens.found({ ...base, story: hub, session: s }).includes('Scene hub 1.'));
  assert.match(screens.found({ ...base, story: hub, session: { ...s, last: { ...s.last, more: 'And then.' } } }), /who waves\.<\/p><p>And then\.<\/p>/);
  const lift = chooseLead(begin(startSession(hub, { mode: 'workout', players: ['A'] }), hub), 'hub/1', 'rank');
  assert.match(screens.effort({ ...base, story: hub, session: lift, tmp: { effort: { ex: hub.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: false } } }), /<p>Glimpse hub 1\./);
});
test('running past, the ways screen shows what you can see from there, and nothing once it is behind you', () => {
  const nav = walking();
  assert.match(screens.choose({ ...base, session: run(), nav: { ...nav, seen: { key: 'one/1', text: 'A man is folding a newspaper.' } } }), /id="seen" data-seen="one\/1"><p>A man is folding a newspaper\.<\/p>/);
  assert.doesNotMatch(screens.choose({ ...base, session: run(), nav }), /id="seen"/);
});

test('no screen asks for a time to arrive by', () => {
  for (const trip of [{}, { places: [{ name: 'The library', lat: 40, lon: -74 }], loop: true }]) assert.doesNotMatch(screens.stepRoute({ ...base, trip }) + screens.stepPace({ ...base, trip }), /type="time"|<h2>By<|to spare|arrival/i);
});
test('the settings turn the music and the voice on and off, and link to the page behind the game only in dev mode', () => {
  const html = screens.settings({ ...base, music: true, muted: true });
  assert.match(html, /data-act="music" aria-pressed="true"><span>Music<\/span><span>On</);
  assert.match(html, /data-act="mute" aria-pressed="false"><span>Voice<\/span><span>Off</);
  assert.match(html, /data-act="credits">Credits</);
  assert.match(html, /class="settings-sign moving"/);
  const tapped = screens.settings({ ...base, tmp: { flipped: 'music' }, music: false });
  assert.match(tapped, /data-act="music" aria-pressed="false" class="flipped"/);
  // Everything that can be switched is in one block, and the ways to other pages are in the next.
  const blocks = screens.settings({ ...base, dev: true }).match(/<div class="row.*?<\/div>/gs);
  assert.deepEqual([...blocks[0].matchAll(/data-act="(\w+)"/g)].map((m) => m[1]), ['music', 'sounds', 'mute', 'units', 'pretend']);
  assert.match(blocks[1], /credits[\s\S]*admin/);
  assert.doesNotMatch(tapped, /settings-sign moving/, 'the sign moves when the page opens, not at each switch');
  assert.doesNotMatch(html, /\.\/admin\//);
  assert.match(screens.settings({ ...base, dev: true }), /href="\.\/admin\/">Admin</);
});
test('the credits list every inspiration in the story files once, by title, with its link', () => {
  const from = (inspiration, by, readMore) => ({ inspiration, by, readMore });
  const html = screens.credits({ ...base, story: { stories: [
    { from: from('The Nose', 'Nikolai Gogol', ['https://example.org/nose', 'https://example.org/2']), beats: [from('The Nose', 'Nikolai Gogol', 'https://example.org/nose'), from('A Letter & a Reply', 'Somebody', 'https://example.org/letter')] },
    { from: from('', '', []), beats: [from('Moby-Dick', 'Herman Melville', 'javascript:x')] },
  ], endings: [from('Homecoming', 'Franz Kafka', 'https://example.org/home')] } });
  const list = html.match(/<ul class="works">(.*?)<\/ul>/s)[1];
  assert.deepEqual([...list.matchAll(/<li>(?:<a [^>]*>)?([^<]*)/g)].map((m) => m[1]), ['Homecoming', 'A Letter &amp; a Reply', 'Moby-Dick', 'The Nose']);
  assert.match(list, /<a href="https:\/\/example\.org\/nose">The Nose<\/a><small>Nikolai Gogol<\/small>/);
  assert.doesNotMatch(list, /javascript/);
});
test('every credit is on the credits page, reached from the settings, and on no other screen', () => {
  const html = screens.credits(base);
  for (const x of ['Endless Moons', 'OpenStreetMap contributors', 'Photon', 'Census', 'RiTa', 'Daniel C. Howe', 'https://nonsens.ing', 'https://www.ericdidierbolton.com', 'How it was made', 'vibecoded over the course of a week', 'storylets-you-want-them', 'GPL-3.0-only', 'ATTRIBUTION.txt', 'LICENSE.txt']) assert.ok(html.includes(x), x);
  assert.match(html, /Alex<br>Calderwood<\/a><i>Developer<\/i>[\s\S]*Eric<br>Bolton<\/a><i>Developer<\/i>/);
  assert.match(screens.credits({ ...base, tmp: { ericFirst: true } }), /Eric<br>Bolton<\/a><i>Developer<\/i>[\s\S]*Alex<br>Calderwood<\/a><i>Developer<\/i>/, 'or the other way round');
  assert.match(html, /<i>Music<\/i><a [^>]*>tricksntraps<\/a><a [^>]*>“Endless Moons”<\/a>/, 'the heading, the artist, the song');
  assert.match(html, /architecture\.<\/p>\s*<p>For more on storylets/);
  const order = ['Your data', 'How it was made', '>Storylet Inspiration<', 'GPL-3.0-only'].map((x) => html.indexOf(x));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(html, /data-act="backFromCredits">Back</);
  const s = played(['one/1']);
  for (const [name, v] of [['landing', base], ['home', base], ['stepLocation', base], ['stepRoute', base], ['stepPace', base], ['workoutSetup', base], ['settings', base], ['pickMap', base], ['menu', { ...base, session: s }], ['found', { ...base, session: s }], ['ended', { ...base, session: finishStory(s, story) }]]) assert.doesNotMatch(screens[name](v), /tricksntraps|OpenStreetMap|ODbL|GPL|CC0|RiTa/, name);
});
test('no screen names a city the player may not be in', () => {
  for (const f of readdirSync(new URL('.', import.meta.url)).filter((x) => /^\d.*\.js$/.test(x) && !/test/.test(x))) {
    const said = readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').replace(/ \/\/ .*$/gm, '');
    assert.doesNotMatch(said, /New York|Manhattan/, f);
  }
});

test('when a lot of map has been asked for, the walk goes on: the screen says so kindly and has no button to press', () => {
  const s = run();
  const html = screens.choose({ ...base, session: s, nav: { ...withOptions({ ...newNav(), pos: { lat: 46.2, lon: -114.2 } }, []), busy: true } });
  assert.match(html, /<p class="walk-note">Go in any direction\.<\/p>/);
  assert.match(html, /<p class="walk-note" id="map-busy">[^<]*later[^<]*keep walking\.<\/p>/i);
  assert.doesNotMatch(html, /tryAgain|No map yet|did not load/);
  assert.doesNotMatch(screens.choose({ ...base, session: s, nav: withOptions({ ...newNav(), pos: { lat: 46.2, lon: -114.2 } }, []) }), /map-busy/);
});

test('a delayed map leaves the destination, its arrow and the walking map slot in place', () => {
  const nav = withOptions(walking(), [{ ...opts[0], thing: '@destination', kind: 'dest' }]);
  const html = screens.choose({ ...base, session: run(), nav: { ...nav, busy: true } });
  assert.match(html, /id="map-busy"/);
  assert.match(html, /Union Square Park/);
  assert.match(html, /class="arrow"/);
  assert.match(html, /id="tilt-slot"/);
  assert.doesNotMatch(html, /Go in any direction|tryAgain/);
});

test('credits explain the hourly count alongside the live map and recorded voices', () => {
  const html = screens.credits({ ...base, reader: 'Michael and Fable' });
  assert.match(html, /Michael and Fable[\s\S]*OpenFreeMap[\s\S]*scrambled form of your network address, used for an hour at most/);
});

// ---- the route ----
const at = (name, m) => ({ name, lat: 40 + m / 111195, lon: -74 });
const route = (places = [at('Cafe', 300), at('The <park>', 600)], more = {}, v = {}) => screens.stepRoute({ ...base, shared: true, gps: { status: 'granted', pos: { lat: 40, lon: -74 } }, trip: { places, loop: true, ...more }, ...v });
const rows = (html) => [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]).filter((i) => i.includes('data-kind'));
const marks = (html) => rows(html).map((i) => i.match(/data-kind="(\w+)"/)[1]);
const inBar = (html) => [...barOf(html).matchAll(/<button[^>]*>([^<]*)</g)].map((m) => m[1]);
test('with a location and no places the default is one tap: a loop from here, with the field there', () => {
  const html = route([]);
  assert.match(html, /<h1>Where to\?<\/h1>/);
  assert.match(html, /<div class="find">[\s\S]*id="to-q"[\s\S]*id="to-list"[\s\S]*data-act="pickMap">Choose on the map</);
  assert.deepEqual(barActs(html), ['goRoute', 'runSetup']);
  assert.match(html, /class="primary" data-act="goRoute" data-loop="1">Loop from here</);
  assert.doesNotMatch(html, /Skip|Next|data-drag/);
});
test('the places are listed in walking order with their numbers, a Remove and a handle; a loop ends back where you started', () => {
  const html = route();
  assert.deepEqual(marks(html), ['stop', 'stop', 'dest']);
  assert.match(rows(html)[0], />1<\/text>[\s\S]*Cafe[\s\S]*data-act="removePlace" data-i="0">Remove<[\s\S]*data-drag="0" aria-label="Move Cafe, 1 of 2/);
  assert.match(rows(html)[1], />2<\/text>[\s\S]*The &lt;park&gt;/);
  assert.match(rows(html)[2], /Back where you started/);
  assert.doesNotMatch(rows(html)[2], /data-drag|Remove/);
  assert.match(html, /id="to-q"/, 'adding the next one is typing again');
  assert.doesNotMatch(html, /Add a stop/);
});
test('the bar has the route as it stands, the other kind, Best order when order can matter, and Back', () => {
  const two = route();
  assert.deepEqual(barActs(two), ['goRoute', 'goRoute', 'runSetup']);
  assert.match(inBar(two)[0], /^Loop, (0\.7 mi|3,?9\d\d ft)$/);
  assert.match(inBar(two)[1], /^One way, /);
  assert.deepEqual(barActs(route([at('a', 300), at('b', 600), at('c', 900)])), ['goRoute', 'goRoute', 'bestOrder', 'runSetup']);
  const one = route(undefined, { loop: false });
  assert.match(one, /class="primary" data-act="goRoute" data-loop="0">One way, /);
  assert.match(inBar(one)[1], /^Loop, /);
  assert.deepEqual(marks(one), ['stop', 'dest'], 'the last place is the destination');
});
test('without a location a place is needed, the first is the start, and one way needs two', () => {
  const none = route([], {}, { shared: false, gps: base.gps });
  assert.match(none, /<h1>Start where\?<\/h1>/);
  assert.match(none, /class="primary" data-act="goRoute" data-loop="1" disabled>/);
  assert.match(none, /Add a place to start from\./);
  const one = route([at('Library', 0)], { loop: false }, { shared: false, gps: base.gps });
  assert.deepEqual(marks(one), ['start']);
  assert.deepEqual(barActs(one), ['goRoute', 'runSetup']);
  assert.doesNotMatch(one, /disabled/);
  const two = route([at('Library', 0), at('Pier', 500)], {}, { shared: false, gps: base.gps });
  assert.deepEqual(marks(two), ['start', 'stop', 'dest']);
  assert.match(rows(two)[2], /Back to Library/);
  assert.match(rows(two)[1], />1<\/text>/);
});
test('one line says which leg is wrong, and the route cannot be taken as it stands', () => {
  const far = route([at('Cafe', 300), at('Far', 9000)]);
  assert.match(words(far), /Too far to walk from Cafe to Far\./);
  assert.match(far, /class="primary" data-act="goRoute" data-loop="1" disabled/);
  assert.match(words(route([at('Cafe', 20)])), /You are already at Cafe\./);
  assert.match(words(route([at('Cafe', 300), at('Door', 320)])), /Cafe and Door are too close together\./);
  assert.match(words(route([at('a', 7000), at('b', 14000)])), /Too far to walk from b back to the start\./);
});
test('at ten places there is no field', () => {
  const html = route(Array.from({ length: 10 }, (_, i) => at(`p${i}`, 100 * (i + 1))));
  assert.doesNotMatch(html, /id="to-q"/);
  assert.match(html, /10 places is the most\./);
});

test('the walking card of a stop has its own mark, its number, what comes after and the distance in all', () => {
  const way = { thing: '@stop', kind: 'stop', name: 'Cafe', lat: 40.003, lon: -74, dist: 300, bearing: 0, no: 1, n: 1, of: 2, then: 'Park', later: [{ lat: 40.006, lon: -74 }] };
  const s = begin(startSession(story, { mode: 'run' }), story);
  const html = screens.choose({ ...base, session: s, nav: { phase: 'ready', pos: { lat: 40, lon: -74 }, heading: 0, options: [way], loose: null } });
  assert.match(html, /class="mark pin-next"[\s\S]*>1<\/text>/);
  assert.match(html, /class="promise">Stop 1 of 2: Cafe</);
  assert.match(words(html), /Then Park\b[\s\S]*in all/);
  assert.match(html, /id="all-0"/);
  assert.doesNotMatch(html, /Go in any direction|data-kind="dest"/);
  assert.notEqual(kindPicture('stop'), kindPicture('dest'));
  assert.notEqual(kindPicture('stop'), kindPicture('no such kind'));
});

test('what waits is a line each under the next place: its number, what and where, and how far, with no story words and no button', () => {
  const s = begin(startSession(story, { mode: 'run' }), story);
  const way = { thing: '@destination', kind: 'dest', name: 'Pier', lat: 40.003, lon: -74, dist: 300, bearing: 0, no: 1 };
  const wait = { thing: s.offer?.[0] || 'x/1', kind: 'food', name: 'Joe\'s <Diner>', lat: 40.001, lon: -74, dist: 111, bearing: 90, no: 2, waiting: true };
  const html = screens.choose({ ...base, session: s, nav: { phase: 'ready', pos: { lat: 40, lon: -74 }, heading: 0, options: [way, wait], loose: null } });
  assert.match(html, /class="mark pin-dest"[\s\S]*To Pier/);
  const line = html.match(/<ol class="options">([\s\S]*?)<\/ol>/)[1];
  assert.match(line, /<li data-way="1">[\s\S]*pin-waiting[\s\S]*>2<\/text>[\s\S]*Cafe, Joe&#39;s &lt;Diner&gt;|Cafe, Joe's &lt;Diner&gt;/);
  assert.match(line, /id="dist-1"/);
  assert.doesNotMatch(line, /<button|class="promise"/);
  assert.equal((html.match(/class="place-card way/g) || []).length, 1);
});

test('the map is right under the cards, the waiting places under the map, and the opening after them, so that the map is on the first screen', () => {
  const s = begin(startSession(story, { mode: 'run' }), story);
  const way = { thing: '@destination', kind: 'dest', name: 'Pier', lat: 40.003, lon: -74, dist: 300, bearing: 0, no: 1 };
  const wait = { thing: 'x/1', kind: 'food', name: 'Diner', lat: 40.001, lon: -74, dist: 111, bearing: 90, no: 2, waiting: true };
  const html = screens.choose({ ...base, session: { ...s, round: 1, opening: 'Words that open it.' }, nav: { phase: 'ready', pos: { lat: 40, lon: -74 }, heading: 0, options: [way, wait], loose: null } });
  const order = ['place-card way', 'id="tilt-slot"', 'class="options"', 'Words that open it.'].map((x) => html.indexOf(x));
  assert.ok(order.every((at, i) => at >= 0 && (!i || at > order[i - 1])), order.join());
});

test('the route page offers routes walked before, under the field and before the search’s own results', () => {
  const past = { v: 1, routes: [[{ name: '10 Alpha Street, New York', lat: 40.001, lon: -74 }, { name: 'Bravo <Cafe>', lat: 40.004, lon: -74 }]] };
  const v = { ...base, shared: false, past, trip: { places: [], loop: true, query: '', results: [{ name: 'Found' }], note: '' } };
  const html = screens.stepRoute(v);
  assert.match(html, /id="to-list"><li class="again"><button class="link" data-act="pickAgain" data-i="0"><span class="marks" aria-hidden="true"><i><\/i><i><\/i><\/span><span class="words">10 Alpha Street, Bravo &lt;Cafe&gt;<\/span><\/button><\/li><li><button class="link" data-act="pickDest"/);
  assert.doesNotMatch(screens.stepRoute({ ...v, past: null }), /class="again"/, 'no history, nothing');
  assert.match(screens.credits(v), /last 100 walks stay on this phone/);
});
