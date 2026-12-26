import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickOpening, openingsFor, openingText, nameTheDestination, arcsOfTheWalk } from './76-pick-the-opening.js';
import { startSession, available, holds, begin } from './30-play-the-session.js';
import { nextSpot } from './78-fill-the-spots.js';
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
  const s = startSession(story(), { mode: 'run', dest: { name: '12 Elm Street' }, now: 5 });
  assert.deepEqual([s.opener, s.opening], ['call', 'To 12 Elm Street, call.']);
  assert.equal(startSession(story(), { mode: 'workout', now: 5 }).opening, 'Out, call.');
});
test('an opening opens its arc in its own walk only, and the arc comes up once they are on their way, with no hunger', () => {
  const s = tinyHub(), first = s.stories[0].id;
  s.openings = [O('mine', ['any'], { opens: [first] }), O('other', ['food'])];
  const walk = (opener) => begin({ ...startSession(s, { mode: 'run', dest: { name: 'A' }, now: 1000 }), opener }, s);
  assert.ok(available(walk('mine'), s).includes(`${first}/1`));
  assert.ok(!available(walk('other'), s).includes(`${first}/1`));
  assert.equal(arcStates(walk('other'), s)[0].state, 'not open'); assert.equal(arcStates(walk('mine'), s)[0].begunWith, true);
  const find = () => ({ kind: 'food', name: 'A', lat: 0, lon: 0, dist: 10 });
  const after = (meters) => ({ ...walk('mine'), walk: { ...walk('mine').walk, path: [{ t: 0, lat: 0, lon: 0 }, { t: 1, lat: meters / 111195, lon: 0 }] } });
  assert.equal(nextSpot(after(30), s, { find, now: 1000 }), null, 'a walk starts with the destination alone');
  const hit = nextSpot(after(80), s, { find, now: 1000 });
  assert.deepEqual([hit.key, hit.why], [`${first}/1`, 'it is why they set out']);
  for (const arc of s.stories[0].beats.flatMap((b) => b.opens || [])) assert.ok(arcsOfTheWalk(s, 'mine').has(arc), 'and what it opens');
  assert.equal(holds('opening mine', walk('mine'), s), true); assert.equal(holds('not opening mine', walk('other'), s), true);
});
test('an ending can wait for how the walk began', () => {
  const s = { ...tinyHub(), endings: [{ id: 'a', opening: ['mine'] }, { id: 'b' }] };
  assert.equal(pickEnding({ done: [], opener: 'mine' }, s).id, 'a');
  assert.equal(pickEnding({ done: [], opener: 'other' }, s).id, 'b'); assert.equal(pickEnding({ done: [] }, s).id, 'b');
});
