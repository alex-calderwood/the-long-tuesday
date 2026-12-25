import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync as makeTempDir, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundle } from './10-bundle-the-game.js';

// Every temp build is removed when the file's tests end (667 were left behind, 4.7 GB, before 2026-12-21).
const made = [];
const mkdtempSync = (prefix) => { const d = makeTempDir(prefix); made.push(d); return d; };
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

test('builds a folder that can be served as it is: page, scripts, story, licence', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  const r = bundle(out);
  assert.equal(r.gaps, 0);
  for (const f of ['index.html', 'story.json', 'LICENSE.txt', 'ATTRIBUTION.txt', '10-look-brutal.css'.replace(/^/, '40-show-the-game/'),
    '40-show-the-game/60-start-the-game.js', '30-tell-the-story/30-play-the-session.js', '20-check-the-story/20-find-the-gaps.js']) {
    assert.ok(existsSync(join(out, f)), `${f} should be in the build`);
  }
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(html, /\.\/40-show-the-game\/60-start-the-game\.js/);
  assert.match(html, /\.\/40-show-the-game\/10-look-brutal\.css/);
});

test('the built story has everything the page needs and nothing from the tests', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const story = JSON.parse(readFileSync(join(out, 'story.json'), 'utf8'));
  assert.ok(story.stories.length >= 8);
  assert.ok(story.people.length >= 5);
  assert.equal(story.pairs, undefined);
  assert.equal(story.clues, undefined);
  assert.ok(story.endings.length >= 3);
  for (const d of ['30-tell-the-story', '40-show-the-game', '20-check-the-story']) {
    assert.deepEqual(readdirSync(join(out, d)).filter((f) => /\.test\.js$|fixture/.test(f)), []);
  }
});

test('refuses to build a story with missing writing', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  const broken = { people: [], stories: [{ id: 'a', name: 'A', icon: '', beats: [] }], exercises: [], endings: [], opening: {} };
  assert.throws(() => bundle(out, { story: broken }), /gap/i);
});

test('the built page has the game name as its title, from the one name constant', async () => {
  const { GAME_NAME } = await import('../40-show-the-game/05-name-the-game.js');
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(html.includes(`<title>${GAME_NAME}</title>`));
  assert.ok(!html.includes('{{'));
  assert.doesNotMatch(html, /surreal|pre-written|description/i, 'no copy in the page head that explains the game');
  for (const f of ['05-name-the-game.js', '45-draw-the-landing.js']) assert.ok(existsSync(join(out, '40-show-the-game', f)), f);
  assert.ok(existsSync(join(out, '30-tell-the-story', '70-list-what-i-have.js')));
});

test('the built story carries every icon', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const story = JSON.parse(readFileSync(join(out, 'story.json'), 'utf8'));
  assert.ok([...story.people, ...story.stories].every((c) => c.icon.startsWith('<svg')));
});

test('the map comes with the build: every tile, the index, and the ODbL notice, as plain files', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const tiles = readdirSync(join(out, 'map'));
  assert.ok(tiles.includes('index.json') && tiles.includes('4073_-7400.json'));
  assert.ok(tiles.length > 800);
  assert.equal(readFileSync(join(out, 'map', '4073_-7400.json'), 'utf8').length > 1000, true);
  const notice = readFileSync(join(out, 'MAP-DATA.txt'), 'utf8');
  assert.match(notice, /OpenStreetMap contributors/);
  assert.match(notice, /Open Database License/);
  assert.match(notice, /New York City/);
  for (const f of ['10-measure-the-ground.js', '60-follow-the-walk.js', '30-pick-the-targets.js']) assert.ok(existsSync(join(out, '35-find-your-way', f)), f);
  assert.deepEqual(readdirSync(join(out, '35-find-your-way')).filter((f) => /\.test\.js$/.test(f)), []);
  assert.ok(existsSync(join(out, '40-show-the-game', '70-load-the-map.js')));
});

test('the destination search comes with the build: an index made from the tiles, and the code to get there on time', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const idx = JSON.parse(readFileSync(join(out, 'map', 'search.json'), 'utf8'));
  assert.ok(idx.streets.length > 11000 && idx.places.length > 11000 && idx.tiles.length > 1000);
  for (const f of ['10-find-the-destination.js', '20-measure-the-streets.js', '30-budget-the-time.js', '40-bend-the-route.js', '50-keep-the-trip.js', '60-say-the-time.js']) assert.ok(existsSync(join(out, '37-get-there-on-time', f)), f);
  assert.deepEqual(readdirSync(join(out, '37-get-there-on-time')).filter((f) => /\.test\.js$/.test(f)), []);
});

test('the build says which version it is, and asks the server to always revalidate', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const v = JSON.parse(readFileSync(join(out, 'version.json'), 'utf8'));
  assert.ok(v.id && v.builtAt);
  assert.match(readFileSync(join(out, '_headers'), 'utf8'), /Cache-Control: no-cache/);
});

test('the test walk is at /admin/, asks not to be indexed, and the game links to it nowhere', () => {
  const out = mkdtempSync(join(tmpdir(), 'running-story-'));
  bundle(out);
  const admin = readFileSync(join(out, 'admin', 'index.html'), 'utf8');
  assert.match(admin, /<meta name="robots" content="noindex">/);
  assert.match(admin, /href="\.\.\/\?pretend=1">Walk it from your chair</);
  for (const f of ['10-pretend-a-walker.js', '20-show-the-strip.js']) assert.ok(existsSync(join(out, '45-look-behind-the-game', f)), f);
  const pages = [join(out, 'index.html'), ...readdirSync(join(out, '40-show-the-game')).map((f) => join(out, '40-show-the-game', f))];
  for (const f of pages) assert.doesNotMatch(readFileSync(f, 'utf8'), /admin/, f);
});
