import { test } from 'node:test';
import assert from 'node:assert/strict';
import { angleBetween, distanceMeters } from '../35-find-your-way/10-measure-the-ground.js';
import { pickTargets, MIN_APART_DEGREES } from '../35-find-your-way/30-pick-the-targets.js';
import { pickWays, DEST } from './40-bend-the-route.js';

const me = { lat: 40.73, lon: -74 };
const at = (m, deg) => ({ lat: me.lat + (m * Math.cos((deg * Math.PI) / 180)) / 110574, lon: me.lon + (m * Math.sin((deg * Math.PI) / 180)) / (111320 * Math.cos((me.lat * Math.PI) / 180)) });
const place = (kind, name, m, deg) => ({ kind, name, ...at(m, deg) });
const data = {
  streets: [],
  corners: [],
  places: [place('green', 'North Park', 400, 0), place('water', 'East Pond', 400, 90), place('transit', 'South Station', 400, 180), place('food', 'West Cafe', 400, 270), place('books', 'Northeast Library', 400, 45)],
};
const things = [{ id: 'a/1', livesAt: ['green'] }, { id: 'b/1', livesAt: ['water'] }, { id: 'c/1', livesAt: ['transit'] }, { id: 'd/1', livesAt: ['food'] }];
const dest = { name: 'Far East Square', ...at(1200, 90) };
// Street distance stand-in: the straight line (the real game uses the street network).
const plan = (slack, extra = {}) => ({ dest, v: 1, slack, stop: 60, direct: distanceMeters(me, dest), toHere: (c) => distanceMeters(me, c), toDest: (c) => distanceMeters(c, dest), ...extra });

test('without a destination the ways are exactly today\'s', () => {
  for (const round of [1, 2, 3, 4]) assert.deepEqual(pickWays(me, data, things, { round }), pickTargets(me, data, things, { round }));
});

test('plenty of slack: three ways in three directions, none of them the destination', () => {
  const w = pickWays(me, data, things, { round: 1, plan: plan(3000) });
  assert.equal(w.length, 3);
  assert.ok(!w.some((o) => o.thing === DEST));
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) assert.ok(angleBetween(w[i].bearing, w[j].bearing) >= MIN_APART_DEGREES);
  // detours: at least one way leads away from the destination
  assert.ok(w.some((o) => angleBetween(o.bearing, 90) >= 90));
});

test('less slack: the ways bend toward the destination, and the destination joins them', () => {
  const w = pickWays(me, data, things, { round: 1, plan: plan(400) });
  const places = w.filter((o) => o.thing !== DEST);
  assert.ok(places.length >= 1 && places.length < 3);
  assert.ok(places.every((o) => angleBetween(o.bearing, 90) < 90), places.map((o) => o.name).join());
  const d = w.find((o) => o.thing === DEST);
  assert.ok(d, 'the destination is one of the ways');
  assert.equal(d.name, 'Far East Square');
  assert.equal(d.kind, 'dest');
});

test('no slack: the destination is the only way', () => {
  const w = pickWays(me, data, things, { round: 1, plan: plan(30) });
  assert.deepEqual(w.map((o) => o.thing), [DEST]);
  assert.deepEqual(pickWays(me, data, things, { round: 1, plan: plan(-200) }).map((o) => o.thing), [DEST]);
});

test('nothing left in the story: the destination is the only way', () => {
  assert.deepEqual(pickWays(me, data, [], { round: 1, plan: plan(3000) }).map((o) => o.thing), [DEST]);
});

test('the stop counts: a slow storyteller narrows the ways', () => {
  const quick = pickWays(me, data, things, { round: 1, plan: plan(500, { stop: 20 }) }).filter((o) => o.thing !== DEST);
  const slow = pickWays(me, data, things, { round: 1, plan: plan(500, { stop: 300 }) }).filter((o) => o.thing !== DEST);
  assert.ok(slow.length < quick.length || slow.length === 0);
});

// ---- loops: the destination is where you stand, and the same budget does the rest
const home = me;
const ring = { streets: [], corners: [], places: [300, 450, 600, 800].flatMap((m, i) => [0, 45, 90, 135, 180, 225, 270, 315].map((deg, j) => place(['green', 'water', 'transit', 'food'][(i + j) % 4], `P${m}-${deg}`, m, deg + i * 7))) };
const loopPlan = (here, slack, extra = {}) => ({ dest: { name: 'home', ...home }, v: 1.2, slack, stop: 60, direct: distanceMeters(here, home), toHere: (c) => distanceMeters(here, c), toDest: (c) => distanceMeters(c, home), loop: true, ...extra });

test('a loop at home: places are offered, the way home never is, even with little time to spare', () => {
  for (const slack of [3000, 900, 300, 100]) {
    const w = pickWays(home, ring, things, { round: 1, plan: loopPlan(home, slack) });
    assert.ok(w.length >= 1, `slack ${slack}`);
    assert.ok(!w.some((o) => o.thing === DEST), `slack ${slack}: home is not a way while you stand at home`);
  }
});

test('a loop at home with no slack still has somewhere to go (an unplanned pick), not an arrival at once', () => {
  const w = pickWays(home, ring, things, { round: 1, plan: loopPlan(home, 0) });
  assert.ok(w.length >= 1 && !w.some((o) => o.thing === DEST));
});

// A whole loop, planned the way the game does each round: take the first way, spend the leg and the stop, re-plan.
function walkLoop(minutes) {
  const v = 1.2, stop = 60, margin = Math.max(180, 0.1 * minutes * 60);
  let here = home, spent = 0, rounds = 0, offered = [];
  const budget = minutes * 60;
  for (let guard = 0; guard < 60; guard++) {
    const left = budget - spent;
    const direct = distanceMeters(here, home);
    const slack = left - margin - direct / v;
    const w = pickWays(here, ring, things, { round: guard + 1, plan: loopPlan(here, slack, { direct, toHere: (c) => distanceMeters(here, c) }) });
    offered.push(w.map((o) => o.thing === DEST ? 'home' : o.name));
    if (w.length === 1 && w[0].thing === DEST) { spent += direct / v; return { rounds, spent, offered, home: true }; }
    const go = w[0]; // the first way offered
    spent += distanceMeters(here, go) / v + stop; here = go; rounds += 1;
  }
  return { rounds, spent, offered, home: false };
}

test('petal depth comes from the time: a longer loop is more choices deep, every loop ends at home inside its time', () => {
  const depth = {};
  for (const minutes of [20, 40, 80, 150]) {
    const r = walkLoop(minutes);
    assert.ok(r.home, `${minutes} min: the walk ended at home`);
    assert.ok(r.spent <= minutes * 60, `${minutes} min: home after ${Math.round(r.spent / 60)} min`);
    depth[minutes] = r.rounds;
  }
  assert.ok(depth[20] >= 1, JSON.stringify(depth));
  assert.ok(depth[150] > depth[20], JSON.stringify(depth));
  assert.ok(depth[80] >= depth[40], JSON.stringify(depth));
});

test('as the time runs down the choices converge on home: the last round before the way home offers fewer places than the first', () => {
  const r = walkLoop(80);
  assert.ok(r.offered[0].length >= 2);
  assert.ok(r.offered.at(-2).length <= r.offered[0].length);
  assert.deepEqual(r.offered.at(-1), ['home']);
});
