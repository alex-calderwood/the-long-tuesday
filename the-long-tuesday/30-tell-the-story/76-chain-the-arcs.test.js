import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyStoryWithArcs, tinyStory, tinyArcs, POSITIONS } from './05-a-tiny-story.fixture.js';
import * as S from './30-play-the-session.js';
import * as A from './76-chain-the-arcs.js';

const story = tinyStoryWithArcs();
const fresh = () => S.begin(S.startSession(story, { mode: 'run', now: 0 }), story);
// One arrival: play the first beat on offer at a place of this kind, as the page does.
const arrive = (s, kind, level = 'success') => {
  const key = s.offer[0];
  const played = S.finishEffort(S.chooseLead(s, key, 'place'), story, level, { place: kind, now: 1000 });
  return played;
};
const next = (s) => S.nextRound(s, story);
const open = (s) => (s.arcs || []).filter((a) => !a.closed);

test('four positions, in this order', () => {
  assert.deepEqual(A.POSITIONS, POSITIONS);
  assert.deepEqual(A.POSITIONS, ['opening', 'development', 'turn', 'closure']);
});

test('the arcs are read off the events: every arc with the events at each position', () => {
  const arcs = A.arcsOf(story);
  assert.deepEqual([...arcs.keys()].sort(), ['a', 'b', 'c', 'd']);
  for (const [, by] of arcs) assert.deepEqual(Object.keys(by), POSITIONS);
});

test('the first arrival opens an arc, with an event that fits the place', () => {
  const s = arrive(fresh(), 'water');
  assert.equal(s.arcs.length, 1);
  assert.equal(s.arcs[0].step, 1);
  assert.equal(s.last.fragment.at, 'opening');
  assert.ok(s.last.fragment.fits.includes('water'), s.last.fragment.id);
  assert.ok(s.last.fragment.text && s.last.fragment.icon);
});

test('every arrival moves exactly one arc exactly one step', () => {
  let s = fresh();
  for (let i = 0; i < 8; i++) {
    const before = JSON.stringify((s.arcs || []).map((a) => [a.id, a.step]));
    s = arrive(s, ['water', 'green', 'transit', 'green'][i % 4]);
    const after = s.arcs.map((a) => [a.id, a.step]);
    const was = new Map(JSON.parse(before));
    const moved = after.filter(([id, step]) => step !== (was.get(id) || 0));
    assert.equal(moved.length, 1, `arrival ${i + 1}: ${JSON.stringify(moved)}`);
    assert.equal(moved[0][1] - (was.get(moved[0][0]) || 0), 1);
    s = next(s);
  }
});

test('an arc goes opening, development, turn, closure, in that order, and closes on the closure', () => {
  let s = fresh();
  const seen = {};
  for (let i = 0; i < 9; i++) { s = arrive(s, 'water'); const f = s.last.fragment; if (!f) break; (seen[f.arc] = seen[f.arc] || []).push(f.at); if (S.nothingLeft(s, story)) break; s = next(s); }
  for (const [arc, ats] of Object.entries(seen)) {
    assert.deepEqual(ats.slice(0, Math.min(4, ats.length)), POSITIONS.slice(0, Math.min(4, ats.length)), arc);
    assert.equal(ats.filter((x) => x === 'closure').length <= 1, true, `${arc} closes once`);
  }
  assert.ok(s.arcs.some((a) => a.closed));
});

test('an event is never played twice in one session', () => {
  let s = fresh(); const ids = [];
  for (let i = 0; i < 9; i++) { s = arrive(s, ['water', 'green'][i % 2]); if (s.last.fragment) ids.push(s.last.fragment.id); if (S.nothingLeft(s, story)) break; s = next(s); }
  assert.ok(ids.length >= 6);
  assert.equal(new Set(ids).size, ids.length);
});

test('at most two arcs are open at once while there are arcs to open', () => {
  let s = fresh();
  for (let i = 0; i < 9; i++) { s = arrive(s, ['water', 'green', 'transit'][i % 3]); assert.ok(open(s).length <= A.OPEN_TARGET, `arrival ${i + 1}: ${open(s).length} open`); if (S.nothingLeft(s, story)) break; s = next(s); }
});

test('where the players go shapes which arcs open: by transit the arc that waits on transit opens, elsewhere it never does', () => {
  let a = fresh(), b = fresh();
  for (let i = 0; i < 8; i++) { a = arrive(a, i < 2 ? 'transit' : 'green'); a = next(a); b = arrive(b, 'water'); b = next(b); }
  assert.ok(a.arcs.some((x) => x.id === 'd'), 'transit opens d');
  assert.ok(!b.arcs.some((x) => x.id === 'd'), 'never visiting transit never opens d');
  assert.notDeepEqual(a.arcs.map((x) => x.id), b.arcs.map((x) => x.id));
});

test('an event that takes something the arc does not hold waits; one whose needs fail waits; the arc goes on by one with no strings', () => {
  const frags = tinyArcs().map((e) => (/^[abc]2-(water|green)$/.test(e.id) ? (e.fits[0] === 'water' ? { ...e, takes: ['nothing-gives-this'] } : { ...e, needs: ['never-set-flag'] }) : e));
  for (const arc of ['a', 'b', 'c']) frags.push({ ...tinyArcs().find((e) => e.id === `${arc}2-water`), id: `${arc}2-any`, fits: ['corner'], takes: [], needs: [] });
  const st = { ...story, fragments: frags };
  let s = S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
  const seen = [];
  for (let i = 0; i < 9; i++) {
    s = S.finishEffort(S.chooseLead(s, s.offer[0], 'place'), st, 'success', { place: 'water', now: 1000 });
    if (s.last.fragment) seen.push(s.last.fragment);
    if (S.nothingLeft(s, st)) break;
    s = S.nextRound(s, st);
  }
  assert.ok(seen.some((f) => f.at === 'development'));
  for (const f of seen.filter((x) => x.at === 'development')) assert.match(f.id, /2-any$/);
  assert.ok(s.arcs.some((a) => a.closed), 'an arc still closes');
});

test('"after" holds an event back until an earlier event has played; "gives" and "takes" carry a thing along the arc', () => {
  const frags = tinyArcs().map((e) => (e.id === 'b2-water' ? { ...e, after: ['b1-water'], takes: ['b-thing'] } : e));
  const st = { ...story, fragments: frags };
  const c = A.candidates({ ...S.startSession(st, { mode: 'run', now: 0 }), arcs: [{ id: 'b', step: 1, held: ['b-thing'], used: ['b1-green'], closed: false }], done: [], log: [], flags: [] }, st, { place: 'water' });
  assert.ok(!c.some((e) => e.id === 'b2-water'), 'b1-water never played');
  const c2 = A.candidates({ ...S.startSession(st, { mode: 'run', now: 0 }), arcs: [{ id: 'b', step: 1, held: ['b-thing'], used: ['b1-water'], closed: false }], done: [], log: [], flags: [] }, st, { place: 'water' });
  assert.ok(c2.some((e) => e.id === 'b2-water'));
});

test('the same walk always gives the same arcs', () => {
  const run = () => { let s = fresh(); const ids = []; for (let i = 0; i < 9; i++) { s = arrive(s, ['water', 'green', 'transit'][(i * 2) % 3]); if (s.last.fragment) ids.push(s.last.fragment.id); if (S.nothingLeft(s, story)) break; s = next(s); } return ids; };
  assert.deepEqual(run(), run());
});

test('an arrival with an event that fits the place picks it; with none that fits, it still moves an arc', () => {
  let s = arrive(fresh(), 'art'); // nothing in the fixture fits art
  assert.equal(s.arcs.length, 1);
  assert.equal(s.last.fragment.at, 'opening');
});

test('with no micro-events at all the game plays as before: nothing added, no arcs', () => {
  const plain = tinyStory();
  const s0 = S.begin(S.startSession(plain, { mode: 'run', now: 0 }), plain);
  const s = S.finishEffort(S.chooseLead(s0, s0.offer[0], 'place'), plain, 'success', { place: 'green', now: 1000 });
  assert.equal(s.last.fragment, undefined);
  assert.deepEqual(s.arcs || [], []);
});

test('ending the session closes every arc still open, with its closure told, so none is left hanging', () => {
  let s = fresh();
  for (let i = 0; i < 5; i++) { s = arrive(s, ['water', 'green'][i % 2]); s = next(s); }
  s = arrive(s, 'water');
  assert.ok(open(s).length >= 1, 'something is still open');
  const ended = S.finishStory(s, story);
  assert.equal(open(ended).length, 0);
  assert.ok(ended.ending.settled.length >= 1);
  for (const x of ended.ending.settled) assert.ok(x.text && x.arc && x.icon);
  assert.ok(ended.arcs.every((a) => a.closed));
});

// Walks without the beats: only the arrivals, each at a kind of place, as the page would report them.
const walk = (st, kinds, rnd, N) => {
  let s = { ...S.startSession(st, { mode: 'run', now: 0 }), round: 1 };
  const opened = {}, closed = {};
  for (let i = 0; i < N; i++) {
    const place = kinds[Math.floor(rnd() * kinds.length)];
    s = { ...s, round: i + 1, log: [...s.log, { round: i + 1, place, with: [] }] };
    const r = A.advance(s, st, { place });
    s = r.state;
    if (!r.fragment) continue;
    if (r.fragment.at === 'opening') opened[r.fragment.arc] = i;
    if (r.fragment.at === 'closure') closed[r.fragment.arc] = i;
  }
  return { s, opened, closed };
};
const lcg = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('simulated walks: every arc that opened closes within eight arrivals, and none is left open at the end', () => {
  const kinds = ['water', 'green', 'transit', 'food', 'art', 'corner', 'books'];
  const rows = [];
  for (let w = 0; w < 60; w++) {
    const rnd = lcg(w + 1);
    const N = 6 + Math.floor(rnd() * 30);
    const { s, opened, closed } = walk(story, kinds, rnd, N);
    for (const arc of Object.keys(opened)) {
      if (closed[arc] !== undefined) assert.ok(closed[arc] - opened[arc] <= 8, `walk ${w}: arc ${arc} took ${closed[arc] - opened[arc]} arrivals`);
      else assert.ok(opened[arc] > N - 9, `walk ${w}: arc ${arc} opened at ${opened[arc]} and was still open after ${N} arrivals`);
    }
    const ended = S.finishStory({ ...s, phase: 'found' }, story);
    assert.ok(ended.arcs.every((a) => a.closed), `walk ${w}: an arc left hanging`);
    rows.push({ N, opened: Object.keys(opened).length, closed: Object.keys(closed).length, settled: ended.ending.settled.length });
  }
  assert.ok(rows.every((r) => r.opened >= 1));
  assert.ok(rows.filter((r) => r.N >= 20).every((r) => r.closed >= 2), JSON.stringify(rows.filter((r) => r.N >= 20 && r.closed < 2)));
});

test('arcs follow the places: walks that never go by transit never open the transit arc, walks that do, sometimes do', () => {
  const rnd = lcg(5);
  let withTransit = 0;
  for (let w = 0; w < 30; w++) {
    const a = walk(story, ['water', 'green', 'food'], rnd, 20);
    assert.equal('d' in a.opened, false);
    if ('d' in walk(story, ['water', 'green', 'transit'], rnd, 20).opened) withTransit++;
  }
  assert.ok(withTransit >= 10, `${withTransit} of 30`);
});
