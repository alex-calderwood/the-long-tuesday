import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWalker, makeClock, WASHINGTON_SQUARE, SPEEDS } from './10-pretend-a-walker.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

const ways = [0, 120, 240].map((deg) => ({ lat: WASHINGTON_SQUARE.lat + (300 / 111195) * Math.cos((deg * Math.PI) / 180), lon: WASHINGTON_SQUARE.lon + (300 / (111195 * 0.758)) * Math.sin((deg * Math.PI) / 180) }));

test('the walker starts in Washington Square and stands still', () => {
  const w = makeWalker();
  const c = w.tick(10, ways);
  assert.deepEqual([c.latitude, c.longitude, c.speed], [WASHINGTON_SQUARE.lat, WASHINGTON_SQUARE.lon, 0]);
  assert.deepEqual(SPEEDS, [1.4, 2.5, 3.5]);
});

test('walking toward a way closes on it at the chosen speed, and stops there', () => {
  const w = makeWalker();
  w.setSpeed(2.5); w.toward(1, ways);
  const c = w.tick(10, ways);
  const gained = distanceMeters(WASHINGTON_SQUARE, ways[1]) - distanceMeters({ lat: c.latitude, lon: c.longitude }, ways[1]);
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
  for (const o of ways.slice(0, 2)) assert.ok(distanceMeters({ lat: c.latitude, lon: c.longitude }, o) > distanceMeters(WASHINGTON_SQUARE, o));
  w.stand();
  assert.equal(w.tick(10, ways).speed, 0);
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
