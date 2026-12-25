// Without a destination the game plays exactly as it did before this folder existed (build s2c, 9c48d36):
// the same places picked from the real tiles, and the same screens, for the same inputs.
// The old code is taken from git and run beside the new; with no git history here, the test is skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { decodeTile, mergeTiles, neighborKeys } from '../35-find-your-way/20-read-the-tiles.js';
import { pickWays } from './40-bend-the-route.js';
import { tinyStory } from '../30-tell-the-story/05-a-tiny-story.fixture.js';
import { startSession, begin, chooseLead, finishEffort, finishStory } from '../30-tell-the-story/30-play-the-session.js';
import { newNav, withOptions, withWhere, step } from '../35-find-your-way/60-follow-the-walk.js';
import { screens } from '../40-show-the-game/50-draw-the-screens.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const BEFORE = '9c48d36';
let old = null;
try { old = { picks: execSync(`git show ${BEFORE}:35-find-your-way/30-pick-the-targets.js`, { cwd: root }).toString(), screens: execSync(`git show ${BEFORE}:40-show-the-game/50-draw-the-screens.js`, { cwd: root }).toString() }; } catch { old = null; }

// The old file, put beside the new one for a moment so its own imports resolve, then removed.
async function importOld(folder, name, text) {
  const file = join(root, folder, `.${name}.before-${BEFORE}.tmp.js`);
  writeFileSync(file, text);
  try { return await import(`${file}?t=${Date.now()}`); } finally { rmSync(file, { force: true }); }
}

const tilesDir = join(root, '60-map-the-city', 'tiles');
const known = new Set(JSON.parse(readFileSync(join(tilesDir, 'index.json'), 'utf8')).tiles);
const around = (p) => mergeTiles(neighborKeys(p.lat, p.lon).map((k) => (known.has(k) ? decodeTile(JSON.parse(readFileSync(join(tilesDir, `${k}.json`), 'utf8'))) : { streets: [], corners: [], places: [] })));
const spots = [{ lat: 40.7308, lon: -73.9973 }, { lat: 40.758, lon: -73.9855 }, { lat: 40.6782, lon: -73.9442 }, { lat: 40.7831, lon: -73.9712 }, { lat: 40.7033, lon: -74.0170 }];
const things = [{ id: 'a/1', livesAt: ['green', 'water'] }, { id: 'b/1', livesAt: ['transit'] }, { id: 'c/1', livesAt: ['food', 'corner'] }, { id: 'd/1', livesAt: ['books'] }];

// Since release s3b every screen shows at least three ways (35-find-your-way widens the search), so the picks may differ from
// 9c48d36 exactly where it showed fewer than three places that suit their beats. Where it showed three that did, they are the same.
test('no destination: the same places as before when before had three that suit, otherwise at least as many ways, from the real tiles', { skip: !old && 'no git history' }, async () => {
  const before = await importOld('35-find-your-way', '30-pick-the-targets', old.picks);
  let same = 0;
  for (const p of spots) {
    const data = around(p);
    for (const round of [1, 2, 3, 5]) {
      const was = before.pickTargets(p, data, things, { round }), now = pickWays(p, data, things, { round });
      if (was.length >= 3 && was.every((w) => w.fit)) { assert.deepEqual(now, was, `${p.lat},${p.lon} round ${round}`); same++; }
      else assert.ok(now.length >= was.length && (now.length >= 3 || was.length >= now.length), `${p.lat},${p.lon} round ${round}`);
    }
  }
  assert.ok(same >= 3, `only ${same} picks were compared as equal`);
});

// Release s3f took these out of every screen on purpose: the game name in the bar, the map credit line, the
// footer, "Nothing leaves the phone", and the dumbbell hint when it does not apply. Nothing else may differ from the old screens.
const tidy = (h) => h
  .replace(/<header class="bar"><span>[^<]*<\/span>/g, '<header class="bar"><span></span>')
  .replace(/<p class="credit">.*?<\/p>\n?/gs, '')
  .replace(/\n?<p class="small">Nothing leaves this phone\. GPL.*?<\/p>/gs, '')
  .replace(/<p class="small">Nothing leaves the phone\.<\/p>/g, '')
  .replace(/\n<p class="small">Fewer dumbbells than players[^<]*<\/p>/g, '')
  .replace(/<g transform="translate\(32 12\) scale\(\.95\)">.*?<\/g>\n?/gs, '')
  .replace(/A runner on a long road toward/, 'A long road toward')
  .replace(/a runner on a road toward/, 'a road toward');

test('no destination: the same screens as before', { skip: !old && 'no git history' }, async () => {
  const before = await importOld('40-show-the-game', '50-draw-the-screens', old.screens);
  const story = tinyStory();
  const base = { story, settings: { pace: 2.2, stretch: 60, source: 'practice', dumbbells: 2, setupPlayers: ['Player 1'] }, tmp: {}, gps: { status: 'idle', speed: null, at: 0 }, saved: null, muted: false, stretchOptions: [20, 60] };
  const run = begin(startSession(story, { mode: 'run', now: 0 }), story);
  const opts = [
    { thing: 'one/1', kind: 'green', name: 'Union Square Park', lat: 40.7359, lon: -73.9911, fit: true },
    { thing: 'two/1', kind: 'transit', name: '8th Street', lat: 40.7305, lon: -73.9923, fit: true },
  ];
  const nav = withWhere(withOptions(step(newNav(), { lat: 40.7308, lon: -73.9973, t: 0, accuracy: 5 }, { pace: 2 }).nav, opts), { label: 'Washington Square North' });
  const found = finishEffort(chooseLead(run, 'one/1', 'place'), story, 'slip', { now: 0 });
  const views = {
    landing: base, home: base, runSetup: base, workoutSetup: base,
    opening: { ...base, session: startSession(story, { mode: 'run', now: 0 }) },
    // (the choose screen without a walk is no longer the old list of buttons: since s3c nothing is picked by a button)
    walking: { ...base, session: run, nav, canCompass: true },
    found: { ...base, session: found },
    ended: { ...base, session: finishStory(found, story) },
    have: { ...base, session: found },
    recap: { ...base, session: found },
  };
  for (const [name, v] of Object.entries(views)) {
    const screen = name === 'walking' ? 'choose' : name;
    assert.equal(screens[screen](v), tidy(before.screens[screen](v)), name);
  }
  // With phone location chosen, the run setup gains the two optional fields (To, By) and nothing else changes.
  const gpsView = { ...base, settings: { ...base.settings, source: 'gps' } };
  const now = screens.runSetup(gpsView);
  const then = tidy(before.screens.runSetup(gpsView));
  assert.equal(now.replace(/<h2>To<\/h2>[\s\S]*?<p id="to-verdict"><\/p>/, ''), then);
});

test('a game saved by the build before (9c48d36) still loads, with no destination, and plays on', { skip: !old && 'no git history' }, async () => {
  const { upgradeSave, offerFor } = await import('../30-tell-the-story/30-play-the-session.js');
  const { upgradeTrip } = await import('./50-keep-the-trip.js');
  const engine = await importOld('30-tell-the-story', '30-play-the-session', execSync(`git show ${BEFORE}:30-tell-the-story/30-play-the-session.js`, { cwd: root }).toString());
  const story = tinyStory();
  let s = engine.begin(engine.startSession(story, { mode: 'run', now: 0 }), story);
  s = engine.finishEffort(engine.chooseLead(s, s.offer[0], 'place'), story, 'success', { now: 1000 });
  s = engine.nextRound(s, story);
  // what 9c48d36's page kept in localStorage
  const kept = JSON.parse(JSON.stringify({ settings: { pace: 1.4, stretch: 60, source: 'gps', dumbbells: 2, setupPlayers: ['Player 1'] }, muted: false, mode: 'run', session: s }));
  const up = upgradeSave(kept.session, story);
  assert.ok(up && up.phase === 'choose' && up.done.length === 1);
  assert.equal(up.trip, undefined);
  assert.equal(upgradeTrip(up.trip, Date.now()), null);
  assert.deepEqual(up.offer, offerFor(up, story));
});
