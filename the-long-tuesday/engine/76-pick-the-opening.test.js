import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalOfTheWalk, pickOpening, openingsFor, openingText, nameTheDestination, UNNAMED, arcsOfTheWalk } from './76-pick-the-opening.js';
import { startSession, available, holds, begin, finishStory } from './30-play-the-session.js';
import { nextSighting } from './78-pick-a-sighting.js';
import { pickEnding } from './50-pick-the-ending.js';
import { arcStates } from './77-open-the-arcs.js';
import { tinyHub } from './05-a-tiny-hub.fixture.js';

const O = (id, goesTo, more = {}) => ({ id, name: id, goesTo, opens: [], opening: `To $destination, ${id}.`, nowhere: '', ...more });
const openings = [O('train', ['transit']), O('cafe', ['food']), O('call', ['any'], { nowhere: 'Out, call.' })];
const story = () => ({ ...tinyHub(), openings });
const many = (dest) => { const n = {}; for (let i = 0; i < 600; i++) { const o = pickOpening(story(), { dest, startedAt: 1700000000000 + i * 977 }); n[o.id] = (n[o.id] || 0) + 1; } return n; };

test('an opening fits the kind of place the destination is, or any, or no destination at all', () => {
  const ids = (dest) => openingsFor(story(), dest).map((o) => o.id);
  assert.deepEqual(ids({ name: 'A', kind: 'transit' }), ['train', 'call']);
  assert.deepEqual(ids({ name: '12 Elm Street' }), ['call'], 'the kind of an address is not known');
  assert.deepEqual(ids(null), ['call']);
});
test('it is picked at random, and one that names the kind of place comes up about twice as often', () => {
  const n = many({ name: 'A', kind: 'food' });
  assert.deepEqual(Object.keys(n).sort(), ['cafe', 'call']);
  assert.ok(n.cafe > 330 && n.cafe < 470, JSON.stringify(n));
});
test('it says the name of the destination, whatever is in the name', () => {
  assert.equal(nameTheDestination(openingText(openings[1], { name: 'Joe $1 & Co' }), { name: 'Joe $1 & Co' }), 'To Joe $1 & Co, cafe.');
  assert.equal(nameTheDestination('It goes past $destination.', { name: UNNAMED }), 'It goes past your destination.', 'chosen on the map, where nothing has a name');
  const s = startSession(story(), { mode: 'run', dest: { name: '12 Elm Street' }, now: 5 });
  assert.deepEqual([s.opener, s.opening], ['call', 'To 12 Elm Street, call.']);
  assert.equal(startSession(story(), { mode: 'workout', now: 5 }).opening, 'Out, call.');
});
test('an opening opens its arc in its own walk only, and the arc comes up once they are on their way', () => {
  const s = tinyHub(), first = s.stories[0].id;
  s.openings = [O('mine', ['any'], { opens: [first] }), O('other', ['food'])];
  const walk = (opener) => begin({ ...startSession(s, { mode: 'run', dest: { name: 'A' }, now: 1000 }), opener }, s);
  assert.ok(available(walk('mine'), s).includes(`${first}/1`));
  assert.ok(!available(walk('other'), s).includes(`${first}/1`));
  assert.equal(arcStates(walk('other'), s)[0].state, 'not open'); assert.equal(arcStates(walk('mine'), s)[0].begunWith, true);
  const find = () => ({ kind: 'food', name: 'A', lat: 0, lon: 0, dist: 10 });
  const after = (meters) => ({ ...walk('mine'), walk: { ...walk('mine').walk, meters } });
  assert.equal(nextSighting(after(30), s, { find, now: 1000 }), null, 'a walk starts with the destination alone');
  const hit = nextSighting(after(80), s, { find, now: 1000 });
  assert.deepEqual([hit.key, hit.why], [`${first}/1`, 'it is why they set out']);
  for (const arc of s.stories[0].beats.flatMap((b) => b.opens || [])) assert.ok(arcsOfTheWalk(s, 'mine').has(arc), 'and what it opens');
  assert.equal(holds('opening mine', walk('mine'), s), true); assert.equal(holds('not opening mine', walk('other'), s), true);
});
test('an ending can wait for how the walk began', () => {
  const s = { ...tinyHub(), endings: [{ id: 'a', opening: ['mine'] }, { id: 'b' }] };
  assert.equal(pickEnding({ done: [], opener: 'mine' }, s).id, 'a');
  assert.equal(pickEnding({ done: [], opener: 'other' }, s).id, 'b'); assert.equal(pickEnding({ done: [] }, s).id, 'b');
});
test('what they set out to do stands until its arc is finished; a walk that ends before that says what became of it', () => {
  const s = tinyHub(), arc = s.stories[0];
  s.openings = [O('mine', ['any'], { opens: [arc.id], goal: 'Find Ann', unfinished: 'You did not find Ann.' })];
  const w = begin(startSession(s, { mode: 'run', now: 1000 }), s), all = { ...w, done: arc.beats.map((b) => ({ key: b.key, story: arc.id, n: b.n, level: 'success' })) };
  assert.deepEqual([goalOfTheWalk(w, s).goal, goalOfTheWalk({ ...all, done: all.done.slice(1) }, s).goal, goalOfTheWalk(all, s), goalOfTheWalk({ ...w, opener: null }, s)], ['Find Ann', 'Find Ann', null, null]);
  assert.equal(finishStory(w, s).ending.before, 'You did not find Ann.');
  assert.equal(finishStory(all, s).ending.before, undefined);
});

test('walks of each kind use every fitting opening before one repeats and avoid a repeat across cycles', async () => {
  const { nextWalkOpening } = await import('./76-pick-the-opening.js');
  const st = { ...story(), openings: [...openings, O('ring', ['any'], { nowhere: 'Out, ring.' })] };
  let history = {};
  const seen = { food: [], transit: [], loose: [] };
  for (let i = 0; i < 7; i++) {
    for (const kind of Object.keys(seen)) {
      const dest = kind === 'loose' ? null : { kind, name: i % 2 ? 'Here' : 'There' };
      const next = nextWalkOpening(st, { dest, startedAt: i * 177 }, history);
      seen[kind].push(next.opening.id);
      history = JSON.parse(JSON.stringify(next.history));
    }
  }
  for (const [kind, ids] of Object.entries(seen)) {
    const fit = openingsFor(st, kind === 'loose' ? null : { kind }).map((o) => o.id).sort();
    for (let i = 0; i + fit.length <= ids.length; i += fit.length) assert.deepEqual(ids.slice(i, i + fit.length).sort(), fit);
    assert.ok(ids.every((id, i) => id !== ids[i - 1]));
  }
});

test('a one-opening walk can repeat and a newly fitting opening can still be used', async () => {
  const { nextWalkOpening } = await import('./76-pick-the-opening.js');
  const st = { ...story(), openings: [openings[2]] };
  const a = nextWalkOpening(st, {});
  const b = nextWalkOpening(st, {}, a.history);
  assert.equal(a.opening, b.opening);
  assert.equal(nextWalkOpening({ ...st, openings: [...st.openings, O('new', ['any'], { nowhere: 'Out.' })] }, {}, b.history).opening.id, 'new');
});
