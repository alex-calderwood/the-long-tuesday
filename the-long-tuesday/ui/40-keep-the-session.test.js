import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveGame, loadGame, forgetGame, usePretendKey, loadOpeningHistory, saveOpeningHistory } from './40-keep-the-session.js';

const fakeStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('a saved game comes back as it was', () => {
  const st = fakeStorage();
  saveGame({ mode: 'run', session: { round: 3 } }, st);
  assert.deepEqual(loadGame(st), { mode: 'run', session: { round: 3 } });
  forgetGame(st);
  assert.equal(loadGame(st), null);
});
test('broken saved text is ignored, not a crash', () => {
  const st = fakeStorage();
  st.setItem('running-story-game', '{nope');
  assert.equal(loadGame(st), null);
});
test('no storage at all is fine', () => {
  assert.doesNotThrow(() => saveGame({ a: 1 }, null));
  assert.equal(loadGame(null), null);
});

// A save exactly as 46706d5 wrote it: no goals key anywhere.
const SAVE_46706d5 = { settings: { pace: 2.2, stretch: 60, source: 'gps', dumbbells: 2, setupPlayers: ['Player 1'] }, muted: false, mode: 'run',
  session: { mode: 'run', phase: 'choose', round: 3, players: [], nextPlayer: 1, found: [{ clue: 'door', level: 'success', round: 1 }, { clue: 'key', level: 'slip', round: 2 }], combined: [], offer: ['moon', 'goose', 'umbrella'], current: null, last: null, lastPair: null, ending: null } };

test('a session saved by the build before goals restores, and carries on with goals', async () => {
  const { goalsOf, setGoal, resolveGoal, listGoals } = await import('../engine/80-keep-the-goals.js');
  const { screens } = await import('./50-draw-the-screens.js');
  const { tinyStory } = await import('../engine/05-a-tiny-story.fixture.js');
  const st = fakeStorage();
  st.setItem('running-story-game', JSON.stringify(SAVE_46706d5));
  const g = loadGame(st);
  assert.deepEqual(g.session, SAVE_46706d5.session); // every old key and value is still there
  const story = { ...tinyStory(), goals: [{ id: 'x', kind: 'green', short: 'the grass', line: 'Grass.' }] };
  assert.deepEqual(goalsOf(g.session), { current: null, log: [] });
  let s = setGoal(g.session, story, [{ thing: 'moon', kind: 'green' }]);
  assert.equal(s.round, 3); assert.deepEqual(s.found, g.session.found); assert.deepEqual(s.offer, g.session.offer);
  s = resolveGoal(s, story, { thing: 'moon', kind: 'green' });
  assert.equal(listGoals(s, story).met, 1);
  saveGame({ ...g, session: s }, st); // and it saves and loads again
  assert.equal(loadGame(st).session.goals.log[0].status, 'met');
  assert.match(screens.menu({ session: g.session, story, muted: false }), /<h1>Menu<\/h1>/); // the old session draws too
});

test('opening history survives clearing the in-progress game', () => {
  const st = fakeStorage();
  saveOpeningHistory({ loose: ['call'] }, st);
  forgetGame(st);
  assert.deepEqual(loadOpeningHistory(st), { loose: ['call'] });
  assert.deepEqual(loadOpeningHistory(null), {});
  st.setItem('running-story-game-openings', '[]');
  assert.deepEqual(loadOpeningHistory(st), {});
});

test('the test walk keeps its game apart from a real one', () => {
  const st = fakeStorage();
  saveGame({ real: true }, st);
  saveOpeningHistory({ loose: ['real'] }, st);
  usePretendKey();
  assert.deepEqual(loadOpeningHistory(st), {});
  saveOpeningHistory({ loose: ['pretend'] }, st);
  assert.deepEqual(loadOpeningHistory(st), { loose: ['pretend'] });
  assert.deepEqual(JSON.parse(st.getItem('running-story-game-openings')), { loose: ['real'] });
  assert.equal(loadGame(st), null);
  saveGame({ pretend: true }, st);
  assert.deepEqual(JSON.parse(st.getItem('running-story-game')), { real: true });
  assert.deepEqual(JSON.parse(st.getItem('running-story-pretend')), { pretend: true });
});

// Saves written by the live build (7b85f6e) with the real story: before the first place, choosing with four storylets told, and in a scene.
test('a game saved by the live build loads and plays on, in this build\'s real story', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const S = await import('../engine/30-play-the-session.js');
  const { readStory } = await import('../check/10-read-the-writing.js');
  const { screens } = await import('./50-draw-the-screens.js');
  const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));
  const known = new Set(story.stories.flatMap((x) => x.beats.map((b) => b.key)));
  const saves = JSON.parse(readFileSync(new URL('./40-a-live-save.fixture.json', import.meta.url), 'utf8'));
  for (const [phase, save] of Object.entries(saves)) {
    const kept = save.session.done.filter((d) => known.has(d.key));
    let s = S.carryOn(S.upgradeSave(save.session, story, save.session.startedAt + 1e6));
    if (kept.length === save.session.done.length) assert.equal(s.phase, phase);
    assert.deepEqual(s.done, kept);
    assert.deepEqual(s.told.map((t) => t.key), kept.map((d) => d.key), 'everything told is in the menu again');
    const menu = screens.menu({ session: s, story, muted: false });
    if (s.told.length) assert.match(menu, /<h2>Script<\/h2>/);
    if (s.phase === 'opening') s = S.begin(s, story);
    if (s.phase === 'found') { screens.found({ session: s, story, muted: false }); s = S.nextRound(s, story); }
    for (let i = 0; i < 3; i++) s = S.nextRound(S.finishEffort(S.chooseLead(s, s.offer[0], 'place'), story, 'slip', { place: 'corner', where: 'Here' }), story);
    assert.equal(s.done.length, kept.length + 3);
    assert.equal(s.told.filter((t) => t.kind === 'scene').length, kept.length + 3);
    assert.equal(S.finishStory(s, story).phase, 'ended');
  }
});

// A save as the live build d054a4c wrote it: old beats and new storylets told, a short fragment under each scene, two open arcs of fragments.
test('a game saved while the old writing was in loads: what is gone is let go, what is left is kept, and the walk goes on', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const S = await import('../engine/30-play-the-session.js');
  const { readStory } = await import('../check/10-read-the-writing.js');
  const { screens } = await import('./50-draw-the-screens.js');
  const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));
  const saves = JSON.parse(readFileSync(new URL('./41-a-save-with-old-writing.fixture.json', import.meta.url), 'utf8'));
  for (const [phase, save] of Object.entries(saves)) {
    const s = S.upgradeSave(save.session, story, save.session.startedAt + 1e6);
    assert.equal(s.phase, phase);
    assert.deepEqual(s.done.map((d) => d.key), ['papers/1', 'papers/2'], phase);
    assert.deepEqual(s.told.map((t) => [t.kind, t.key]), [['scene', 'papers/1'], ['scene', 'papers/2']], phase);
    assert.equal(s.arcs, undefined);
    assert.ok(!JSON.stringify([s.last, s.ending]).includes('"fragment"') && !(s.ending && s.ending.settled));
    screens.menu({ session: s, story, muted: false });
    if (phase === 'ended') continue;
    let t = S.carryOn(s);
    if (t.phase === 'found') { screens.found({ session: t, story, muted: false }); t = S.nextRound(t, story); }
    t = S.finishEffort(S.chooseLead(t, t.offer[0], 'place'), story, 'success', { place: 'corner', where: 'Here' });
    assert.equal(t.done.length, 3);
    assert.equal(S.finishStory(t, story).phase, 'ended');
  }
});

test('past routes are kept under their own name, and the test walk’s under its own', async () => {
  const k = await import('./40-keep-the-session.js?routes');
  const kept = new Map(), storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, x) => kept.set(key, x) };
  assert.equal(k.loadRoutes(storage), null);
  k.saveRoutes({ v: 1, routes: [] }, storage);
  k.usePretendKey(); k.saveRoutes({ v: 1, routes: [[]] }, storage);
  assert.deepEqual([...kept.keys()], ['running-story-game-routes', 'running-story-pretend-routes']);
  kept.set('running-story-pretend-routes', '{broken');
  assert.equal(k.loadRoutes(storage), null);
});
