// The arcs, run against the real writing with the whole engine: simulated walks, each arrival at a kind of place chosen at random.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readStory } from '../20-check-the-story/10-read-the-writing.js';
import { PLACE_KINDS } from '../20-check-the-story/20-find-the-gaps.js';
import * as S from './30-play-the-session.js';
import { arcsOf } from './76-chain-the-arcs.js';

const story = readStory(fileURLToPath(new URL('../10-write-the-story', import.meta.url)));
const lcg = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

function walk(seed, N, kinds = PLACE_KINDS) {
  const rnd = lcg(seed);
  let s = S.begin(S.startSession(story, { mode: 'run', now: 1000 * seed }), story);
  const rows = [];
  for (let i = 0; i < N; i++) {
    const key = s.offer[Math.floor(rnd() * s.offer.length)];
    const before = new Map(s.arcs.map((a) => [a.id, a.step]));
    s = S.finishEffort(S.chooseLead(s, key, 'place'), story, ['success', 'slip', 'fail'][Math.floor(rnd() * 3)], { place: kinds[Math.floor(rnd() * kinds.length)], now: 1000 * seed + 60000 * (i + 1) });
    const moved = s.arcs.filter((a) => a.step !== (before.get(a.id) || 0));
    rows.push({ i, fragment: s.last.fragment, moved });
    if (S.nothingLeft(s, story) || i === N - 1) break;
    s = S.nextRound(s, story);
  }
  return { s, rows };
}

test('real writing: every arrival moves exactly one arc exactly one step, while any arc remains', (t) => {
  let arrivals = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { rows } = walk(seed, 30);
    for (const r of rows) {
      arrivals++;
      assert.ok(r.fragment, `seed ${seed} arrival ${r.i + 1}: no micro-event`);
      assert.equal(r.moved.length, 1, `seed ${seed} arrival ${r.i + 1}`);
      assert.equal(r.moved[0].step - (r.fragment.step - 1), 1);
    }
  }
  t.diagnostic(`${arrivals} arrivals over 40 simulated walks; each moved exactly one arc one step`);
});

test('real writing: every opened arc closes within eight arrivals of opening, and none is left hanging at the end', (t) => {
  const spans = [];
  let opened = 0, closedInWalk = 0, settledAtEnd = 0, endedOpen = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const N = 8 + (seed % 5) * 3; // 8 to 20 arrivals, a session
    const { s, rows } = walk(seed, N);
    const at = {};
    for (const r of rows) {
      if (r.fragment.at === 'opening') { at[r.fragment.arc] = r.i; opened++; }
      if (r.fragment.at === 'closure') { spans.push(r.i - at[r.fragment.arc] + 1); closedInWalk++; }
    }
    for (const [arc, i] of Object.entries(at)) {
      const closed = rows.some((r) => r.fragment.arc === arc && r.fragment.at === 'closure');
      if (!closed) assert.ok(i >= rows.length - 8, `seed ${seed}: arc ${arc} opened at ${i + 1} of ${rows.length} and had time to close but did not`);
    }
    const ended = S.finishStory(s, story);
    endedOpen += ended.arcs.filter((a) => !a.closed).length;
    settledAtEnd += ended.ending.settled.length;
    assert.equal(ended.ending.settled.length, s.arcs.filter((a) => !a.closed).length);
    for (const x of ended.ending.settled) assert.ok(x.text && x.icon);
  }
  assert.equal(endedOpen, 0);
  assert.ok(Math.max(...spans) <= 8, `longest arc: ${Math.max(...spans)} arrivals`);
  const mean = spans.reduce((a, b) => a + b, 0) / spans.length;
  t.diagnostic(`60 walks of 8 to 20 arrivals: ${opened} arcs opened, ${closedInWalk} closed by their own closure, ${settledAtEnd} settled when the walk ended, 0 left open; arcs took ${mean.toFixed(2)} arrivals on average from opening to closure (min ${Math.min(...spans)}, max ${Math.max(...spans)})`);
});

test('real writing: a long walk opens and closes every arc there is, and uses no micro-event twice', (t) => {
  const arcs = [...arcsOf(story).keys()];
  const { s, rows } = walk(3, 60);
  assert.deepEqual(s.arcs.map((a) => a.id).sort(), arcs.sort());
  assert.ok(s.arcs.every((a) => a.closed), 'all closed by their own closures');
  const told = rows.filter((r) => r.fragment);
  const ids = told.map((r) => r.fragment.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(told.length, 4 * arcs.length, 'one micro-event per step of every arc, and then the arcs are all told');
  t.diagnostic(`one long walk: ${rows.length} arrivals, ${s.arcs.length} arcs opened and closed in ${told.length} micro-events`);
});

test('real writing: where the players go shapes the arcs (water walks and transit walks open different arcs first)', (t) => {
  const first = (kinds) => { const c = {}; for (let seed = 1; seed <= 40; seed++) { const { rows } = walk(seed, 3, kinds); for (const r of rows.filter((x) => x.fragment.at === 'opening')) c[r.fragment.arc] = (c[r.fragment.arc] || 0) + 1; } return c; };
  const water = first(['water']), transit = first(['transit']);
  t.diagnostic(`first three arrivals, 40 walks: by water ${JSON.stringify(water)}; by transit ${JSON.stringify(transit)}`);
  assert.notDeepEqual(water, transit);
  assert.ok((water.flood || 0) > (transit.flood || 0) || (transit.canister || 0) > (water.canister || 0));
});
