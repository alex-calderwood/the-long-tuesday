import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWalker, makeClock, SAMPLE, SPEEDS, TIMES } from './10-pretend-a-walker.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { metersFromPath } from '../navigation/34-follow-the-streets.js';

const ways = [0, 120, 240].map((deg) => ({ lat: SAMPLE.lat + (300 / 111195) * Math.cos((deg * Math.PI) / 180), lon: SAMPLE.lon + (300 / (111195 * 0.758)) * Math.sin((deg * Math.PI) / 180) }));

test('the walker starts in Washington Square and stands still', () => {
  const w = makeWalker();
  const c = w.tick(10, ways);
  assert.deepEqual([c.latitude, c.longitude, c.speed], [SAMPLE.lat, SAMPLE.lon, 0]);
  assert.deepEqual([...SPEEDS].sort((a, b) => a - b), SPEEDS);
  assert.ok(SPEEDS.length >= 8 && SPEEDS[0] < 1.4 && SPEEDS.at(-1) >= 5, 'from a stroll to a sprint');
  assert.deepEqual(TIMES, [1, 2, 5, 10, 15]);
});

test('walking toward a way closes on it at the chosen speed, and stops there', () => {
  const w = makeWalker();
  w.setSpeed(2.5); w.toward(1, ways);
  const c = w.tick(10, ways);
  const gained = distanceMeters(SAMPLE, ways[1]) - distanceMeters({ lat: c.latitude, lon: c.longitude }, ways[1]);
  assert.ok(Math.abs(gained - 25) < 1, `${gained}`);
  assert.equal(c.speed, 2.5);
  let last;
  for (let i = 0; i < 40; i++) last = w.tick(5, ways);
  assert.ok(distanceMeters({ lat: last.latitude, lon: last.longitude }, ways[1]) < 1);
  assert.equal(last.speed, 0);
  assert.equal(w.walking, false);
});

test('walking away heads where no way is, and standing still stops', () => {
  const w = makeWalker();
  w.away(ways.slice(0, 2));
  let c = w.tick(100, ways);
  for (const o of ways.slice(0, 2)) assert.ok(distanceMeters({ lat: c.latitude, lon: c.longitude }, o) > distanceMeters(SAMPLE, o));
  w.stand();
  assert.equal(w.tick(10, ways).speed, 0);
});

test('on a map it keeps to the streets: by the corner to what is seen there, and straight on past it when it keeps going', () => {
  const at = (n, e) => ({ lat: SAMPLE.lat + n / 111195, lon: SAMPLE.lon + e / (111195 * Math.cos((SAMPLE.lat * Math.PI) / 180)) });
  const road = (name, pts) => ({ name, points: pts.map(([n, e]) => { const p = at(n, e); return [p.lat, p.lon]; }) });
  const streets = [road('Main Street', [[-300, 0], [0, 0], [40, 0], [900, 0]]), road('Elm Street', [[40, 0], [40, 300]])], turn = at(40, 0), cafe = { name: 'Cafe', ...at(45, 100) }, park = { name: 'Park', ...at(500, 3) };
  const go = (w, meters) => { let c; for (let i = 0; i < meters; i++) { c = w.tick(1 / 1.4); assert.ok(Math.min(...streets.map((s) => metersFromPath({ lat: c.latitude, lon: c.longitude }, s.points.map(([lat, lon]) => ({ lat, lon }))))) < 7); } return { lat: c.latitude, lon: c.longitude }; };
  const there = makeWalker(SAMPLE, { streets: () => streets });
  there.toward(0, [cafe], turn);
  assert.ok(distanceMeters(go(there, 39), turn) < 3); assert.ok(distanceMeters(go(there, 110), cafe) < 1); assert.equal(there.walking, false);
  const on = makeWalker(SAMPLE, { streets: () => streets });
  on.toward(0, [park]); go(on, 10); on.stand(); on.goOn(turn);
  assert.ok(distanceMeters(go(on, 80), at(90, 0)) < 3); assert.ok(distanceMeters(go(on, 420), park) < 1);
  const away = makeWalker(SAMPLE, { streets: () => streets }); away.away([]); go(away, 700);
});

test('the clock runs ten times as fast when asked, without jumping', () => {
  let real = 1000;
  const clock = makeClock(() => real);
  real = 2000;
  assert.equal(clock.now(), 2000);
  clock.setFactor(10);
  assert.equal(clock.now(), 2000);
  real = 3000;
  assert.equal(clock.now(), 12000);
});
