import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newNav, step, withOptions, withNowhere, withHeading, withWays } from './60-follow-the-walk.js';
import { stepToward, distanceMeters, turnNeeded } from './10-measure-the-ground.js';

const start = { lat: 40.7308, lon: -73.9973 };
const park = { thing: 'moon', kind: 'green', name: 'Union Square Park', lat: 40.7359, lon: -73.9911, fit: true };
const cafe = { thing: 'tomorrow', kind: 'food', name: 'The Cafe', lat: 40.7260, lon: -74.0030, fit: true };
const fix = (p, t, extra = {}) => ({ lat: p.lat, lon: p.lon, t, accuracy: 8, ...extra });

function ready() {
  let nav = newNav();
  nav = step(nav, fix(start, 0, { speed: 0 }), { pace: 2 }).nav;
  return withOptions(nav, [park, cafe]);
}

test('first reading: a position, no options yet, nothing to say', () => {
  const r = step(newNav(), fix(start, 0), { pace: 2 });
  assert.equal(r.nav.phase, 'finding');
  assert.deepEqual(r.nav.pos, { lat: start.lat, lon: start.lon, t: 0, accuracy: 8 });
  assert.deepEqual(r.say, []);
  assert.equal(r.arrived, null);
});

test('options carry a live distance and bearing from where you stand', () => {
  const nav = ready();
  assert.equal(nav.phase, 'ready');
  assert.ok(Math.abs(nav.options[0].dist - distanceMeters(start, park)) < 0.01);
  assert.ok(nav.options[0].bearing > 30 && nav.options[0].bearing < 60);
});

test('speed comes from the phone, or from two readings when the phone gives none', () => {
  let nav = ready();
  const p2 = stepToward(start, park, 20);
  assert.equal(step(nav, fix(p2, 10000, { speed: 2.4 }), { pace: 2 }).nav.speed, 2.4);
  const s = step(nav, fix(p2, 10000), { pace: 2 }).nav.speed;
  assert.ok(Math.abs(s - 2) < 0.05, String(s));
});

test('walking toward the park, the distance to it shrinks and the other one grows', () => {
  let nav = ready();
  let pos = start; let t = 0;
  const d0 = nav.options.map((o) => o.dist);
  for (let i = 0; i < 10; i++) { pos = stepToward(pos, park, 5); t += 2000; nav = step(nav, fix(pos, t, { speed: 2.5 }), { pace: 2 }).nav; }
  assert.ok(nav.options[0].dist < d0[0] - 40);
  assert.ok(nav.options[1].dist > d0[1]);
});

test('the heading from your walking is used, and the compass overrides it', () => {
  let nav = ready();
  const p2 = stepToward(start, park, 30);
  nav = step(nav, fix(p2, 10000), { pace: 2 }).nav;
  assert.equal(nav.headingFrom, 'gps');
  assert.ok(nav.heading > 30 && nav.heading < 60);
  nav = withHeading(nav, 270, 'compass');
  assert.deepEqual([nav.heading, nav.headingFrom], [270, 'compass']);
  assert.equal(withHeading(nav, 10, 'gps').heading, 270, 'walking direction does not override the compass');
  assert.equal(withHeading(nav, NaN, 'compass').heading, 270);
});

test('the arrow turns as you turn', () => {
  let nav = withHeading(ready(), 0, 'compass');
  const a0 = turnNeeded(nav.options[0].bearing, nav.heading);
  nav = withHeading(nav, 90, 'compass');
  const a1 = turnNeeded(nav.options[0].bearing, nav.heading);
  assert.ok(Math.abs(((a0 - a1 + 360) % 360) - 90) < 0.001);
});

test('milestones are spoken once each, in few words, as you close in', () => {
  let nav = ready();
  let pos = start, t = 0; const said = [];
  for (let i = 0; i < 200 && !said.includes('done'); i++) {
    pos = stepToward(pos, park, 4); t += 1500;
    const r = step(nav, fix(pos, t, { speed: 2.6 }), { pace: 2 });
    nav = r.nav; said.push(...r.say);
    if (r.arrived) said.push('done');
  }
  assert.deepEqual(said.filter((s) => s !== 'done').length, 3);
  assert.ok(said.every((s) => s === 'done' || s.split(' ').length <= 3));
  assert.match(said[0], /^Park, \d+ ft\.$/);
});

test('a whole walk: you arrive at the park, hold the pace, and the level is a success', () => {
  let nav = ready();
  let pos = start, t = 0, r;
  do { pos = stepToward(pos, park, 3.5); t += 1000; r = step(nav, fix(pos, t, { speed: 3.5 }), { pace: 2 }); nav = r.nav; } while (!r.arrived && t < 600000);
  assert.equal(r.arrived.name, 'Union Square Park');
  assert.equal(r.arrived.thing, 'moon');
  assert.equal(r.level, 'success');
  assert.ok(distanceMeters(pos, park) <= 30);
});

test('a slow walk with a long pause still arrives; at half pace the level is a fail', () => {
  let nav = ready();
  let pos = start, t = 0, r;
  do { pos = stepToward(pos, cafe, 1.2); t += 1000; r = step(nav, fix(pos, t, { speed: 1.2 }), { pace: 2 }); nav = r.nav; } while (!r.arrived && t < 900000);
  assert.equal(r.arrived.name, 'The Cafe');
  assert.equal(r.level, 'fail');
});

test('a place added on the way starts from here, and the ones already there keep how far they were at first', () => {
  const nav = step(withWays(ready(), [park]), fix(stepToward(start, park, 100), 60000, { speed: 2 }), { pace: 2 }).nav;
  const both = withWays(nav, [park, cafe]);
  assert.equal(both.phase, 'ready');
  assert.ok(both.options[0].from - both.options[0].dist > 95, 'the park was further at first');
  assert.ok(Math.abs(both.options[1].from - both.options[1].dist) < 1);
  assert.equal(both.leg, nav.leg, 'the pace so far is kept');
});

test('no map here, or no location, is its own state with a reason', () => {
  const n = withNowhere(step(newNav(), fix(start, 0), { pace: 2 }).nav, 'outside');
  assert.deepEqual([n.phase, n.why, n.options], ['nowhere', 'outside', []]);
  assert.equal(step(n, fix(start, 1000), { pace: 2 }).arrived, null);
});

test('a distance can be hushed, and what is said names the place it is about', () => {
  const at = { lat: 40.73, lon: -73.99 }, north = (m) => ({ lat: at.lat + m / 111195, lon: at.lon });
  const start = withOptions(step(newNav(), { ...at, t: 0, accuracy: 5 }, { pace: 2 }).nav, [{ thing: 'a/1', kind: 'food', name: 'Deli', ...north(205) }]);
  const fix = { ...north(10), t: 5000, accuracy: 5 };
  const said = step(start, fix, { pace: 2 });
  assert.deepEqual([said.say.length, said.about], [1, 'a/1']);
  const asked = [];
  const hushed = step(start, fix, { pace: 2, hush: (o, m) => { asked.push([o.thing, m]); return true; } });
  assert.deepEqual([hushed.say, hushed.about, asked], [[], null, [['a/1', 200]]]);
});

test('a stop is not something that step arrives at: the trip keeps count of them', () => {
  const nav = withOptions({ ...newNav(), pos: { lat: 40, lon: -74, t: 0 } }, [{ thing: '@stop', kind: 'stop', name: 'Cafe', lat: 40, lon: -74 }]);
  assert.equal(step(nav, { lat: 40, lon: -74, t: 1000, accuracy: 5 }, { pace: 2 }).arrived, null);
});
