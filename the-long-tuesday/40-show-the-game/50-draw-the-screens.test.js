import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { tinyStory } from '../30-tell-the-story/05-a-tiny-story.fixture.js';
import { startSession, begin, chooseLead, finishEffort, nextRound, finishStory } from '../30-tell-the-story/30-play-the-session.js';
import { screens } from './50-draw-the-screens.js';
import { GAME_NAME } from './05-name-the-game.js';
import { LOCATION_WORDS } from './30-feel-the-pace.js';

const story = tinyStory();
const base = { story, settings: { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] }, tmp: {}, gps: { status: 'idle', speed: null, at: 0 }, saved: null, muted: false, stretchOptions: [20, 60] };
const played = (keys, mode = 'run') => {
  let s = begin(startSession(story, { mode, players: mode === 'workout' ? ['A'] : [] }), story);
  keys.forEach((k, i) => { s = finishEffort(chooseLead(s, k), story, ['success', 'slip', 'fail'][i % 3]); if (i < keys.length - 1) s = nextRound(s, story); });
  return s;
};
const count = (html, re) => (html.match(re) || []).length;
const words = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');

test('"What I have" shows only the people met, each with icon and name, and the stories started, with how far along', () => {
  const html = screens.have({ ...base, session: played(['one/1', 'one/2', 'one/3', 'three/1']) });
  for (const p of story.people) {
    assert.ok(html.includes(p.name), p.id);
    assert.ok(html.includes(p.icon), `icon of ${p.id}`);
  }
  assert.equal(count(html, /data-person=/g), 3);
  assert.equal(count(html, /data-story=/g), 2);
  assert.match(html, /data-story="one"[^>]*data-closed="true"/);
  assert.match(html, /data-story="three"[^>]*data-closed="false"/);
  assert.ok(html.includes(story.stories[0].icon) && html.includes('One'));
  assert.match(words(html), /recap one\/3/, 'the last thing that happened with the cat');
});

test('"What I have" before anything has happened shows nobody and no pairs', () => {
  const html = screens.have({ ...base, session: null });
  assert.equal(count(html, /data-person=/g), 0);
  assert.doesNotMatch(html, /pair|combine/i);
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
    have: screens.have({ ...base, session: s }),
    recap: screens.recap({ ...base, session: s }),
    ended: screens.ended({ ...base, session: finishStory(s, story) }),
  };
  for (const [name, html] of Object.entries(pages)) assert.doesNotMatch(words(html), EXPLAINING, name);
  assert.equal(screens.combine, undefined, 'no combining screen');
});

test('choosing in practice shows the next beat of each story on offer, by its icon, name and lead', () => {
  const html = screens.choose({ ...base, session: played(['one/1']) && nextRound(played(['one/1']), story) });
  assert.equal(count(html, /data-act="pick"/g), 3);
  assert.match(html, /data-beat="one\/2"/);
  assert.ok(html.includes('lead one/2'));
  assert.ok(html.includes(story.stories[0].icon));
});

test('a storylet with its own icon shows that icon on the choice, not its story\'s', () => {
  const st = JSON.parse(JSON.stringify(story));
  st.stories[0].beats[1].icon = '<svg viewBox="0 0 64 64"><path d="M9 9"/></svg>';
  const html = screens.choose({ ...base, story: st, session: nextRound(played(['one/1']), st) });
  assert.ok(html.includes('<path d="M9 9"/>'));
});

test('lifting: the choice is the move for that beat, with its lead and the knee-friendly swap', () => {
  const html = screens.choose({ ...base, session: begin(startSession(story, { mode: 'workout', players: ['A'] }), story) });
  assert.match(html, /Move [ab]/);
  assert.ok(html.includes('lead one/1'));
  assert.match(html, /swap/);
});

test('a beat found shows the story name, the level, and the text; the last beat of a story says it closed, without explaining', () => {
  const html = screens.found({ ...base, session: played(['one/1']) });
  assert.ok(html.includes('One') && html.includes('one/1 success'));
  assert.doesNotMatch(html, /data-closed/);
  const end = screens.found({ ...base, session: played(['one/1', 'one/2', 'one/3']) });
  assert.match(end, /data-closed="true"/);
});

test('the page title and the header both come from the one name constant', () => {
  assert.ok(screens.home(base).includes(`<h1>${GAME_NAME}</h1>`));
  assert.ok(screens.home(base).includes(`<span>${GAME_NAME}</span>`));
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
  const gpsSetup = { ...base, settings: { ...base.settings, source: 'gps' } };
  assert.match(screens.runSetup(gpsSetup), /data-act="useLocation"/);
  for (const status of ['asking', 'granted', 'declined', 'blocked', 'unavailable', 'timeout', 'insecure', 'unsupported']) {
    const html = screens.runSetup({ ...gpsSetup, gps: { status, speed: null, at: 0 }, browser: 'safari' });
    assert.ok(html.includes(LOCATION_WORDS[status].replace(/'/g, '&#39;')) || html.includes(LOCATION_WORDS[status]), status);
    assert.match(html, /data-act="usePractice"/, `${status}: practice is always offered`);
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

test('the walking screen credits OpenStreetMap and says so before there is a compass', () => {
  const html = screens.choose({ ...base, session: run(), nav: walking(), canCompass: true });
  assert.match(html, /© <a href="https:\/\/www\.openstreetmap\.org\/copyright">OpenStreetMap contributors<\/a>, under the ODbL/);
  assert.match(html, /Arrows point north until you start walking/);
  assert.match(html, /data-act="compass"/);
});

test('before the first reading, outside the map, and with nothing near each say so plainly and offer practice', () => {
  assert.match(screens.choose({ ...base, session: run(), nav: newNav() }), /Finding you/);
  const out = screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), 'outside') });
  assert.match(out, /New York City/);
  assert.match(out, /data-act="usePractice"/);
  const empty = screens.choose({ ...base, session: run(), nav: withNowhere(newNav(), 'empty') });
  assert.match(empty, /No places near/);
  assert.match(empty, /data-act="newPlaces"/);
});

test('practice mode keeps the buttons: without a walk the choose screen is the old one', () => {
  const html = screens.choose({ ...base, session: run(), nav: null });
  assert.equal(count(html, /data-act="pick"/g), 3);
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

test('goal: shows on the walking screen with a running list, and in What I have', async () => {
  const { goalBlock } = await import('./50-draw-the-screens.js');
  const story = { goals: [{ id: 'a', kind: 'green', short: 'the grass', line: 'Grass line.' }, { id: 'b', thing: 'door', short: 'the door', line: 'Door line.' }, { id: 'c', kind: 'water', short: 'the water', line: 'Water line.' }] };
  const session = { goals: { current: 'c', log: [{ id: 'a', status: 'met', round: 1 }, { id: 'b', status: 'dropped', round: 2 }] } };
  const html = goalBlock({ session, story });
  assert.match(html, /Goal<\/span> Water line\./);
  assert.match(html, /Goals: 1 met, 1 dropped/);
  assert.match(html, /met: the grass/); assert.match(html, /dropped: the door/);
  assert.doesNotMatch(goalBlock({ session, story }, { full: true }), /Water line/);
  assert.equal(goalBlock({ session: { found: [] }, story }), '');
});
