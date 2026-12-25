import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveGame, loadGame, forgetGame, usePretendKey } from './40-keep-the-session.js';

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
  const { goalsOf, setGoal, resolveGoal, listGoals } = await import('../30-tell-the-story/80-keep-the-goals.js');
  const { screens } = await import('./50-draw-the-screens.js');
  const { tinyStory } = await import('../30-tell-the-story/05-a-tiny-story.fixture.js');
  const st = fakeStorage();
  st.setItem('running-story-game', JSON.stringify(SAVE_46706d5));
  const g = loadGame(st);
  assert.deepEqual(g.session, SAVE_46706d5.session); // every old key and value is still there
  const story = { ...tinyStory(), goals: [{ id: 'x', kind: 'green', short: 'the grass', line: 'Grass.' }] };
  assert.deepEqual(goalsOf(g.session), { current: null, log: [], timer: null, promises: null, payoff: null });
  let s = setGoal(g.session, story, [{ thing: 'moon', kind: 'green' }]);
  assert.equal(s.round, 3); assert.deepEqual(s.found, g.session.found); assert.deepEqual(s.offer, g.session.offer);
  s = resolveGoal(s, story, { thing: 'moon', kind: 'green' });
  assert.equal(listGoals(s, story).met, 1);
  saveGame({ ...g, session: s }, st); // and it saves and loads again
  assert.equal(loadGame(st).session.goals.log[0].status, 'met');
  assert.match(screens.have({ session: g.session, story, muted: false }), /What I have/); // the old session draws too
});

test('the test walk keeps its game apart from a real one', () => {
  const st = fakeStorage();
  saveGame({ real: true }, st);
  usePretendKey();
  assert.equal(loadGame(st), null);
  saveGame({ pretend: true }, st);
  assert.deepEqual(JSON.parse(st.getItem('running-story-game')), { real: true });
  assert.deepEqual(JSON.parse(st.getItem('running-story-pretend')), { pretend: true });
});
