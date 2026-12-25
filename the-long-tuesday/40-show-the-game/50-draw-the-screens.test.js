import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { tinyHub } from '../30-tell-the-story/05-a-tiny-hub.fixture.js';
import { tinyStory, tinyStoryWithArcs } from '../30-tell-the-story/05-a-tiny-story.fixture.js';
import { startSession, begin, chooseLead, finishEffort, nextRound, finishStory } from '../30-tell-the-story/30-play-the-session.js';
import { screens, aboutHtml, goalBlock } from './50-draw-the-screens.js';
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
test('the menu holds what you carry, what has happened with its place, where you are headed and the script', () => {
  const st = { ...hub, goals: [{ id: 'g', kind: 'food', short: 's', line: 'Find some lunch.' }] };
  const html = screens.menu({ ...base, story: st, session: { ...inHub('hub/1', 'hub/2'), goals: { current: 'g', log: [] } } });
  assert.deepEqual([...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), ['What you carry', 'What has happened', 'Where you are headed', 'Script']);
  assert.ok(html.includes('A can of soup') && html.includes('It is warm.') && html.includes(hub.things[0].icon));
  assert.match(html, /Recap hub 1\. <span class="at">Place hub\/1<\/span>[\s\S]*Recap hub 2\./);
  assert.match(html, /Find some lunch\./);
  assert.match(html, /<h3>Place hub\/2, \d+:\d\d<\/h3><p><span class="who-says">A voice<\/span>Ann\. Give them the can\.<\/p><p><span class="who-says">Ann<\/span>Here\.<\/p>/);
});
test('a part of the menu with nothing in it is left out, and nothing else is in it', () => {
  const empty = screens.menu({ ...base, story: hub, session: begin(startSession(hub, { mode: 'run' }), hub) });
  assert.doesNotMatch(empty, /<h2>/);
  assert.deepEqual(acts(empty), ['backFromMenu', 'endWalk', 'mute']);
  assert.doesNotMatch(screens.menu({ ...base, session: null }), /<h2>/);
  const html = screens.menu({ ...base, story: hub, session: inHub('hub/1') });
  assert.doesNotMatch(html, /data-person|parts so far|Goals|What I have|So far/);
  assert.doesNotMatch(html, /\bAnn\b/, 'her name has not been learned');
});

test('the landing screen is the name, a drawing, and one button', () => {
  const html = screens.landing(base);
  assert.equal(count(html, /<h1>/g), 1);
  assert.ok(html.includes(`<h1>${GAME_NAME}</h1>`));
  assert.match(html, /<svg[^>]*viewBox/);
  assert.equal(count(html, /<button/g), 1);
  assert.doesNotMatch(html, /<p>/);
});

// Copy that tells the player what the game is, what is about to happen, or how it works.
const EXPLAINING = /surreal|written in advance|made up while you play|you earn|find out what|each way leads|each move leads|every pair|combine|what you know so far|the result depends|each round you|hold it well|ease off and|leads to:|is about to/i;

test('no screen explains the game: home, setups, opening, choosing, finding, lifting, the end', () => {
  const s = played(['one/1']);
  const w = played(['one/1'], 'workout');
  const pages = {
    home: screens.home(base),
    runSetup: screens.runSetup(base),
    workoutSetup: screens.workoutSetup(base),
    opening: screens.opening({ ...base, session: startSession(story, { mode: 'run' }) }),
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
  assert.ok(html.includes('One') && html.includes('one/1 success'));
  assert.doesNotMatch(words(html).replace(/one\/\d \w+/g, ''), /\b(success|slip|fail)\b/);
  assert.doesNotMatch(html, /data-closed/);
  const end = screens.found({ ...base, session: played(['one/1', 'one/2', 'one/3']) });
  assert.match(end, /data-closed="true"/);
});

test('the page title and the header both come from the one name constant', () => {
  assert.ok(screens.home(base).includes(`<h1>${GAME_NAME}</h1>`));
  assert.ok(!screens.home(base).includes(`<span>${GAME_NAME}</span>`), 'the name is not repeated in the bar');
  const root = fileURLToPath(new URL('..', import.meta.url));
  assert.match(readFileSync(join(root, '40-show-the-game/index.html'), 'utf8'), /<title>\{\{GAME_NAME\}\}<\/title>/);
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
  assert.deepEqual(hits, ['40-show-the-game/05-name-the-game.js:2']);
});

test('the run setup offers a "Use my location" button and says what happened in plain words', () => {
  const gpsSetup = base;
  assert.match(screens.runSetup(gpsSetup), /data-act="useLocation"/);
  for (const status of ['asking', 'granted', 'declined', 'blocked', 'unavailable', 'timeout', 'insecure', 'unsupported']) {
    const html = screens.runSetup({ ...gpsSetup, gps: { status, speed: null, at: 0 }, browser: 'safari' });
    assert.ok(html.includes(LOCATION_WORDS[status].replace(/'/g, '&#39;')) || html.includes(LOCATION_WORDS[status]), status);
    assert.doesNotMatch(html, /practice|Stretch/i, status);
  }
  assert.doesNotMatch(screens.runSetup({ ...gpsSetup, gps: { status: 'blocked', speed: null, at: 0 } }), /refused/i);
});

// ---- walking screens ----
import { newNav, withOptions, withWhere, withHeading, withNowhere, step } from '../35-find-your-way/60-follow-the-walk.js';
const run = () => begin(startSession(story, { mode: 'run' }), story);
const opt = (k) => k;
const here = { lat: 40.7308, lon: -73.9973 };
const opts = [
  { thing: 'one/1', kind: 'green', name: 'Union Square Park', lat: 40.7359, lon: -73.9911, fit: true },
  { thing: 'two/1', kind: 'transit', name: '8th Street–New York University', lat: 40.7305, lon: -73.9923, fit: true },
  { thing: 'three/1', kind: 'corner', name: '5th Avenue & East 9th Street', lat: 40.7335, lon: -73.9945, fit: false },
];
const walking = (extra = {}) => withWhere(withOptions(step(newNav(), { ...here, t: 0, accuracy: 5 }, { pace: 2 }).nav, opts), { label: 'Washington Square North' });

test('walking, the screen shows where you are, three ways with arrows and distances, and no choice buttons', () => {
  const html = screens.choose({ ...base, session: run(), nav: walking(), canCompass: true });
  assert.match(html, /<div class="where" id="where">Washington Square North<\/div>/);
  assert.equal(count(html, /data-way="/g), 3);
  assert.equal(count(html, /class="arrow"/g), 3);
  assert.match(html, /id="dist-0">\d+(\.\d)? (ft|mi)</);
  assert.ok(html.includes('Union Square Park') && html.includes('Subway') && html.includes('Park'));
  assert.doesNotMatch(html, /data-act="pick"/);
  assert.doesNotMatch(html, /Each way leads to something different|Round \d/);
});

test('the arrow points at the bearing, and turns with the compass', () => {
  const nav = walking();
  const b0 = Math.round(nav.options[0].bearing);
  assert.match(screens.choose({ ...base, session: run(), nav }), new RegExp(`--turn:${b0}deg`), 'no heading yet: north is up');
  const turned = withHeading(nav, 90, 'compass');
  const t = Math.round(((nav.options[0].bearing - 90 + 540) % 360) - 180);
  assert.match(screens.choose({ ...base, session: run(), nav: turned }), new RegExp(`--turn:${t}deg`));
});

test('the map credit, licence, privacy note and build id sit behind one small icon, not on the screens; the walking screen says so before there is a compass', () => {
  const html = screens.choose({ ...base, session: run(), nav: walking(), canCompass: true });
  assert.doesNotMatch(html, /OpenStreetMap|GPL|Build |Nothing leaves/);
  assert.doesNotMatch(screens.home(base), /OpenStreetMap|GPL|Build |Nothing leaves/);
  const about = aboutHtml('42f4ed3');
  assert.match(about, /© <a href="https:\/\/www\.openstreetmap\.org\/copyright">OpenStreetMap contributors<\/a>, under the ODbL/);
  assert.match(about, /GPL-3\.0-only/);
  assert.match(about, /ATTRIBUTION\.txt/);
  assert.match(about, /LICENSE\.txt/);
  assert.match(about, /Build 42f4ed3\./);
  assert.match(about, /street address you type/, 'it says what leaves the phone, now that an address does');
  assert.match(readFileSync(new URL('./index.html', import.meta.url), 'utf8'), /<details class="about"><summary aria-label="About this game">i<\/summary>/);
  assert.match(html, /Arrows point north until you start walking/);
  assert.match(html, /data-act="compass"/);
});

test('before the first reading, outside the map, and with nothing near each say so plainly and offer Try again and Back', () => {
  assert.match(screens.choose({ ...base, session: run(), nav: newNav() }), /Finding where you are\./);
  for (const why of ['outside', 'nogps', 'empty']) {
    const html = screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), why) });
    assert.match(html, /data-act="tryAgain">Try again</, why);
    assert.match(html, /data-act="home">Back</, why);
    assert.doesNotMatch(html, /practice|newPlaces/i, why);
  }
  assert.match(screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), 'outside') }), /New York City/);
});

// A walk is played by moving: the only buttons on its screens are system controls.
const acts = (html) => [...new Set([...html.matchAll(/data-act="(\w+)"/g)].map((m) => m[1]))].sort();
test('the walking, opening and scene screens have no play buttons', () => {
  const opening = screens.opening({ ...base, session: startSession(story, { mode: 'run' }) });
  assert.deepEqual(acts(opening), ['menu', 'mute']);
  assert.deepEqual(acts(screens.choose({ ...base, session: run(), nav: walking(), canCompass: true })), ['compass', 'menu', 'mute']);
  assert.deepEqual(acts(screens.found({ ...base, session: played(['one/1']) })), ['menu', 'mute']);
  assert.deepEqual(acts(screens.found({ ...base, session: played(['one/1'], 'workout') })), ['menu', 'mute']);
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
  assert.match(html, /The phone can&#39;t see you lift, so tell it how the set went\./);
  for (const [level, said] of [['success', 'Did the whole set'], ['slip', 'Did part of it'], ['fail', 'Stopped early']]) assert.equal(count(html, new RegExp(`data-level="${level}" aria-pressed="false">${said}<`, 'g')), 2);
});

test('the time and the lateness are said as a person would', async () => {
  const { timeLeftText } = await import('./50-draw-the-screens.js');
  assert.equal(timeLeftText(90), 'You have 1:30 left.');
  assert.equal(timeLeftText(-1), 'You are late. Keep going.');
});

// Item 7: no on-screen button picks a story. Choosing is walking to a place (or turning); in practice and lifting the engine puts forward its first beat.
const CHOICE_BUTTON = /data-act="pick"|data-beat=|class="choice"/;
test('no screen has a button that picks a story, in any mode, at any point of a session', () => {
  const run = () => begin(startSession(story, { mode: 'run' }), story);
  const lift = () => begin(startSession(story, { mode: 'workout', players: ['A'] }), story);
  const s = played(['one/1', 'two/1', 'three/1']);
  const views = [
    ['landing', base], ['home', base], ['runSetup', base], ['workoutSetup', base],
    ['opening', { ...base, session: startSession(story, { mode: 'run' }) }],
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
  const css = readFileSync(join(dir, '10-look-brutal.css'), 'utf8');
  const colors = new Set((css.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g) || []).map((c) => c.toLowerCase()));
  assert.deepEqual([...colors].sort(), ['#0a0a0a', '#ffe500']);
  assert.doesNotMatch(css, /box-shadow|text-shadow|gradient|opacity|border-radius:\s*[1-9]/);
  const art = readFileSync(join(dir, '45-draw-the-landing.js'), 'utf8');
  assert.doesNotMatch(art, /#[0-9a-f]{3,6}|opacity|rgb/i);
  const svgs = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? svgs(join(d, f)) : f.endsWith('.svg') ? [join(d, f)] : []));
  const all = svgs(join(dir, '../10-write-the-story'));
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
  assert.match(goalBlock({ session: { goals: { current: 'b', log: [] } }, story: st }), /Water line\./);
  assert.equal(goalBlock({ session: { found: [] }, story: st }), '');
  const src = readFileSync(new URL('./50-draw-the-screens.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /instead of \$|You reached \$|too late for/, 'no sentence is built from a goal\'s short words');
});

test('an arrival with a micro-event shows it under the beat, with its icon; one without shows nothing extra', () => {
  const st = tinyStoryWithArcs();
  let s = begin(startSession(st, { mode: 'run', now: 0 }), st);
  s = finishEffort(chooseLead(s, s.offer[0], 'place'), st, 'success', { place: 'water', now: 1 });
  const f = s.last.fragment;
  assert.ok(f, 'the arrival opened an arc');
  const html = screens.found({ ...base, story: st, session: s });
  assert.match(html, new RegExp(`data-arc="${f.arc}"`));
  assert.match(html, /data-at="opening"/);
  assert.ok(html.includes(f.text));
  assert.ok(html.includes(f.icon));
  assert.equal(count(screens.found({ ...base, session: played(['one/1']) }), /data-arc=/g), 0);
});

test('the ending tells how each arc left open was settled, and shows nothing when none was', () => {
  const st = tinyStoryWithArcs();
  let s = begin(startSession(st, { mode: 'run', now: 0 }), st);
  s = finishEffort(chooseLead(s, s.offer[0], 'place'), st, 'success', { place: 'water', now: 1 });
  const ended = finishStory(s, st);
  const html = screens.ended({ ...base, story: st, session: ended });
  assert.equal(count(html, /data-settled=/g), ended.ending.settled.length);
  assert.ok(ended.ending.settled.length >= 1);
  for (const x of ended.ending.settled) assert.ok(html.includes(x.text));
  assert.equal(count(screens.ended({ ...base, session: finishStory(played(['one/1']), story) }), /data-settled=/g), 0);
});

test('every bird is opaque, so nothing drawn behind it shows through, and the opening picture is solid shapes', () => {
  const landing = readFileSync(new URL('./45-draw-the-landing.js', import.meta.url), 'utf8');
  assert.match(landing, /<svg class="landing-art"[^>]*fill="currentColor" stroke="none"/);
  assert.doesNotMatch(landing, /<circle[^>]*r="1[0-9]"/, 'no round head: the runner is never a stick figure');
  const icon = readFileSync(new URL('../10-write-the-story/30-follow-the-stories/80-the-goose-at-the-bus-stop/story.svg', import.meta.url), 'utf8');
  assert.match(icon, /class="soft solid"/);
  // every bird drawn in the game is opaque: the goose icons and both pigeons
  const root = fileURLToPath(new URL('../10-write-the-story/', import.meta.url));
  for (const f of ['30-follow-the-stories/80-the-goose-at-the-bus-stop/1-the-stop.svg', '30-follow-the-stories/80-the-goose-at-the-bus-stop/4-afloat.svg', '37-chain-the-fragments/70-the-enlisted/2-pigeon.svg', '30-follow-the-stories/90-whose-cat/3-a-pigeon.svg']) {
    assert.match(readFileSync(join(root, f), 'utf8'), /class="soft solid"/, f);
  }
  assert.match(readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8'), /\.icon \.solid \{ fill: var\(--paper\)/);
});

test('addresses in the destination list are left-aligned and the list has no bullets', () => {
  const css = readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8');
  assert.match(css, /#to-list \.link \{[^}]*text-align: left/);
  assert.match(css, /#to-list \{[^}]*list-style: none/);
});

test('the info icon has one place on every screen, in the page and never over it: the left end of the bar, or the foot of landing and home', () => {
  const s = played(['one/1']);
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  const effort = { ex: story.exercises[0], turns: [{ holders: ['p1'], mirrors: [] }], turn: 0, remaining: 30, started: false };
  const pages = { runSetup: base, workoutSetup: base, opening: { ...base, session: startSession(story, { mode: 'run' }) }, choose: { ...base, session: run(), nav: walking() }, effort: { ...base, session: lift, tmp: { effort } }, report: { ...base, session: lift }, found: { ...base, session: s }, menu: { ...base, session: s }, ended: { ...base, session: finishStory(s, story) } };
  for (const [name, v] of Object.entries(pages)) {
    assert.match(screens[name](v), /<header class="bar"><span data-about><\/span>/, name);
    assert.equal(count(screens[name](v), /data-about/g), 1, name);
  }
  for (const name of ['landing', 'home']) assert.match(screens[name](base), /<div class="foot" data-about><\/div>(\n<\/div>)?$/, name);
  const css = readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css.match(/\.about \{[^}]*\}/)[0], /fixed|absolute|sticky/);
});
test('the menu button is on every game screen, and only there', () => {
  const lift = chooseLead(begin(startSession(story, { mode: 'workout', players: ['A'] }), story), 'one/1', 'rank');
  assert.match(screens.report({ ...base, session: lift }), /data-act="menu"/);
  for (const name of ['home', 'runSetup', 'workoutSetup']) assert.doesNotMatch(screens[name](base), /data-act="menu"/, name);
});
test('on the lifting report the way on appears once everybody has answered, and nothing disabled looks struck out', () => {
  let s = begin(startSession(story, { mode: 'workout', players: ['A', 'B'] }), story);
  s = chooseLead(s, s.offer[0], 'rank');
  assert.doesNotMatch(screens.report({ ...base, session: s, tmp: { reports: { p1: 'fail' } } }), /doneReport|Go on/);
  assert.match(screens.report({ ...base, session: s, tmp: { reports: { p1: 'fail', p2: 'slip' } } }), /data-act="doneReport">Go on with the story</);
  const css = readFileSync(new URL('./10-look-brutal.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /line-through/);
  assert.match(css, /button:disabled \{ border-style: dashed/);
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
