import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTrip, startLeg, arriveAt, check, canRecover, tripPlan, upgradeTrip, HOLD_SECONDS, OVER_SECONDS } from './50-keep-the-trip.js';
import { DEST } from './40-bend-the-route.js';
import { margin } from './30-budget-the-time.js';

const t0 = new Date(2026, 11, 18, 18, 0).getTime();
const s = (n) => t0 + n * 1000;
const dest = { name: 'Union Square', lat: 40.7359, lon: -73.9911 };
const trip0 = () => newTrip({ dest, by: s(40 * 60), setting: 1.25, now: t0 }); // plans at 1.0 m/s
const way = (thing, toDest) => ({ thing, kind: 'green', name: thing, toDest, lat: 0, lon: 0 });
const destWay = { thing: DEST, kind: 'dest', name: 'Union Square', toDest: 0, lat: 0, lon: 0 };

test('a trip is plain data and survives a save', () => {
  const t = trip0();
  assert.deepEqual(JSON.parse(JSON.stringify(t)), t);
  assert.equal(t.dest.name, 'Union Square');
  assert.equal(t.by, s(2400));
});

test('legs and stops are measured from the walk itself', () => {
  let t = startLeg(trip0(), { now: s(0), slack: 900, meters: { a: 400, b: 300 } });
  t = arriveAt(t, { now: s(400), thing: 'a' });
  assert.deepEqual(t.legs, [{ meters: 400, seconds: 400 }]);
  t = startLeg(t, { now: s(470), slack: 700, meters: { c: 200 } });
  assert.deepEqual(t.stops, [70]);
  assert.deepEqual(t.slackLog.map((x) => x.slack), [900, 700]);
  // a phone put away on the found screen for 15 minutes counts as a 5-minute stop at most
  const away = startLeg(arriveAt(t, { now: s(600), thing: 'c' }), { now: s(1500), slack: 300, meters: {} });
  assert.equal(away.stops.at(-1), 300);
});

test('a leg counts the street distance to where you actually arrived, not to the place itself', () => {
  // arrival is noticed up to 30 m short of the place: on short legs that would make the walk look far faster than it is
  let t = startLeg(trip0(), { now: s(0), slack: 900, meters: { a: 110 } });
  t = arriveAt(t, { now: s(60), thing: 'a', meters: 80 });
  assert.deepEqual(t.legs, [{ meters: 80, seconds: 60 }]);
});

test('the plan uses the measured pace and the time left', () => {
  const t = { ...trip0(), legs: [{ meters: 1200, seconds: 1200 }] };
  const p = tripPlan(t, { now: s(600), direct: 1000, stop: 60 });
  assert.equal(p.left, 1800);
  assert.ok(Math.abs(p.slack - (1800 - margin(1800) - 1000 / p.v)) < 1e-9);
});

test('slowing down within a leg shows at once: the leg so far counts once it is a minute old', () => {
  // two fast legs, then a leg toward the destination where only 60 m were gained in 120 s
  let t = { ...trip0(), legs: [{ meters: 600, seconds: 400 }, { meters: 600, seconds: 400 }] };
  t = startLeg(t, { now: s(800), slack: 300, meters: { [DEST]: 1000 } });
  const before = tripPlan(t, { now: s(920), direct: 940, stop: 60 }).v;
  const r = check(t, { now: s(920), ways: [destWay], direct: 940, toWay: () => 940, stop: 60 });
  assert.ok(r.v < before - 0.2, `${r.v} vs ${before}`);
  // under a minute in, too soon to judge
  const early = check(t, { now: s(830), ways: [destWay], direct: 990, toWay: () => 990, stop: 60 });
  assert.ok(Math.abs(early.v - before) < 1e-9);
});

const reading = (t, n, direct, ways, toWay = () => 300) => check(t, { now: s(n), ways, direct, toWay, stop: 60 });

test('falling behind: two readings at least 10 s apart, 30 s or more late, then straight there, said once', () => {
  assert.equal(HOLD_SECONDS, 10); assert.equal(OVER_SECONDS, 30);
  let t = trip0();
  const ways = [way('a', 900), way('b', 1000)];
  // 2400 s left at the start; at 2000 s, 460 s left, and 520 m direct at 1 m/s is 60 s late
  let r = reading(t, 2000, 520, ways);
  assert.equal(r.ways.length, 2); assert.deepEqual(r.say, []);
  r = reading(r.trip, 2005, 520, r.ways);
  assert.equal(r.ways.length, 2, 'two readings only 5 s apart are not enough');
  r = reading(r.trip, 2011, 450, r.ways); // 389 s left, 450 s to walk: 61 s late
  assert.deepEqual(r.ways.map((w) => w.thing), [DEST]);
  assert.deepEqual(r.say, ['Straight to Union Square. 1 minute late.']);
  assert.ok(r.trip.lateBy > 0);
  r = reading(r.trip, 2030, 500, r.ways);
  assert.deepEqual(r.say, [], 'said once, not at every reading');
  // three or more minutes later than first said, more than two minutes on: said again
  r = reading(r.trip, 2200, 500, r.ways); // 200 s left, 500 s to walk
  assert.deepEqual(r.say, ['Straight to Union Square. 5 minutes late.']);
});

test('a moment\'s slip is not falling behind', () => {
  let t = trip0();
  const ways = [way('a', 900)];
  let r = reading(t, 2000, 520, ways); // 60 s late
  r = reading(r.trip, 2015, 400, r.ways); // back on time
  r = reading(r.trip, 2030, 520, r.ways); // late again: a new first reading
  assert.equal(r.ways.length, 1);
  assert.deepEqual(r.say, []);
});

test('once gone straight there, it stays there: it never flips back during the walk', () => {
  let t = trip0();
  let r = reading(t, 2000, 520, [way('a', 900)]);
  r = reading(r.trip, 2011, 520, r.ways);
  assert.equal(r.trip.direct, true);
  r = reading(r.trip, 2020, 100, r.ways); // suddenly on time again
  assert.deepEqual(r.ways.map((w) => w.thing), [DEST]);
  assert.equal(r.trip.direct, true);
  // the next round may go back to places only if the slack is past the margin plus one stop
  assert.equal(canRecover(r.trip, { slack: margin(600) + 59, left: 600, stop: 60 }), false);
  assert.equal(canRecover(r.trip, { slack: margin(600) + 61, left: 600, stop: 60 }), true);
});

test('a way on screen is taken away only after two readings 10 s apart over its limit by 30 s, and stays away', () => {
  let t = trip0();
  // 1000 s left, direct 300 m: slack = 1000 - 180 - 300 = 520. Way a costs (toWay + 700 - 300) + 60.
  const ways = [way('a', 700), way('b', 300), destWay];
  const toWay = (over) => (w) => (w.thing === 'a' ? over : 100);
  let r = check(t, { now: s(1400), ways, direct: 300, toWay: toWay(80 + 20), stop: 60 }); // cost 560, 40 over
  assert.equal(r.ways.length, 3);
  r = check(r.trip, { now: s(1415), ways: r.ways, direct: 300, toWay: toWay(100), stop: 60 });
  assert.deepEqual(r.ways.map((w) => w.thing), ['b', DEST]);
  r = check(r.trip, { now: s(1430), ways: r.ways, direct: 300, toWay: toWay(0), stop: 60 });
  assert.deepEqual(r.ways.map((w) => w.thing), ['b', DEST], 'it does not come back this round');
});

test('just over the limit, but under the 30 s band, never takes a way away', () => {
  let t = trip0();
  let ways = [way('a', 700)];
  // walking toward both a and the destination at 1 m/s: the cost of a and the slack both hold still, a stays 20 s over
  for (let n = 0; n < 6; n++) ({ trip: t, ways } = check(t, { now: s(1400 + n * 15), ways, direct: 300 - 15 * n, toWay: () => 80 - 15 * n, stop: 60 }));
  assert.equal(ways.length, 1);
});

test('when every place is taken away, the destination is the way', () => {
  let t = trip0();
  let r = check(t, { now: s(1400), ways: [way('a', 1500)], direct: 300, toWay: () => 400, stop: 60 });
  r = check(r.trip, { now: s(1411), ways: r.ways, direct: 300, toWay: () => 400, stop: 60 });
  assert.deepEqual(r.ways.map((w) => w.thing), [DEST]);
  assert.deepEqual(r.say, ['Straight to Union Square.']);
});

test('a saved walk: an old save has no trip; one long past its time is dropped', () => {
  assert.equal(upgradeTrip(undefined, t0), null);
  assert.equal(upgradeTrip({ nonsense: 1 }, t0), null);
  const t = trip0();
  assert.deepEqual(upgradeTrip(t, s(100)), t);
  // a leg or stop under way when the page closed is not measured
  const mid = arriveAt(startLeg(t, { now: s(0), slack: 900, meters: { a: 400 } }), { now: s(400), thing: 'a' });
  const back = upgradeTrip(startLeg(mid, { now: s(430), slack: 800, meters: { b: 100 } }), s(2000));
  assert.equal(back.leg, null); assert.equal(back.stopAt, null);
  assert.deepEqual(upgradeTrip(mid, s(2000)).stops, []);
  assert.equal(upgradeTrip(t, s(2400 + 31 * 60)), null);
});

test('a loop trip is plain data: the flag survives a save', () => {
  const t = newTrip({ dest: { name: 'home', lat: 40.73, lon: -74 }, by: 5000000, setting: 1.4, now: 1000, loop: true });
  assert.equal(t.loop, true);
  assert.equal(upgradeTrip(JSON.parse(JSON.stringify(t)), 2000).loop, true);
  assert.equal(newTrip({ dest: { name: 'x', lat: 1, lon: 2 }, by: 5000000, setting: 1.4, now: 1000 }).loop, false);
});
