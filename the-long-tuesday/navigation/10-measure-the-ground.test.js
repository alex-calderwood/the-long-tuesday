import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, bearingDegrees, turnNeeded, angleBetween, compassWord, formatDistance, useUnits, unitsFor, speedBetween, stepToward } from './10-measure-the-ground.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const wsp = { lat: 40.7308, lon: -73.9973 }; // Washington Square
const unionSq = { lat: 40.7359, lon: -73.9911 };

test('distance: zero to itself, and about 110 km per degree of latitude', () => {
  assert.equal(distanceMeters(wsp, wsp), 0);
  near(distanceMeters({ lat: 40, lon: -74 }, { lat: 41, lon: -74 }), 111195, 200);
  near(distanceMeters(wsp, unionSq), 740, 40);
});

test('bearing: north, east, south, west and in between', () => {
  const o = { lat: 40.7, lon: -74 };
  near(bearingDegrees(o, { lat: 40.71, lon: -74 }), 0, 0.01);
  near(bearingDegrees(o, { lat: 40.7, lon: -73.99 }), 90, 0.1);
  near(bearingDegrees(o, { lat: 40.69, lon: -74 }), 180, 0.01);
  near(bearingDegrees(o, { lat: 40.7, lon: -74.01 }), 270, 0.1);
  const ne = bearingDegrees(wsp, unionSq);
  assert.ok(ne > 30 && ne < 60, String(ne));
});

test('the arrow turns as you turn: it points the bearing minus your heading', () => {
  assert.equal(turnNeeded(90, 90), 0);
  assert.equal(turnNeeded(90, 0), 90);
  assert.equal(turnNeeded(0, 90), -90);
  assert.equal(turnNeeded(10, 350), 20);
  assert.equal(turnNeeded(350, 10), -20);
  assert.equal(turnNeeded(180, 0), 180);
  assert.equal(turnNeeded(0, 180), 180);
  assert.equal(angleBetween(350, 10), 20);
});

test('compass words are American English and wrap around', () => {
  assert.equal(compassWord(0), 'north');
  assert.equal(compassWord(44), 'northeast');
  assert.equal(compassWord(180), 'south');
  assert.equal(compassWord(359), 'north');
  assert.equal(compassWord(-90), 'west');
});

test('distances read in feet, then miles, rounded', () => {
  assert.equal(formatDistance(0), '0 ft');
  assert.equal(formatDistance(10), '35 ft');
  assert.equal(formatDistance(30), '100 ft');
  assert.equal(formatDistance(100), '330 ft');
  assert.equal(formatDistance(300), '980 ft');
  assert.equal(formatDistance(500), '1,650 ft');
  assert.equal(formatDistance(804), '2,650 ft', 'half a mile is still in feet');
  assert.equal(formatDistance(815), '0.5 mi', 'and anything over it is in miles');
  assert.equal(formatDistance(1609), '1.0 mi');
  assert.equal(formatDistance(20000), '12 mi');
});

test('speed from two fixes, and nothing when time did not pass', () => {
  const a = { ...wsp, t: 0 };
  const b = { ...stepToward(wsp, unionSq, 30), t: 10000 };
  near(speedBetween(a, b), 3, 0.05);
  assert.equal(speedBetween(a, { ...wsp, t: 0 }), null);
});

test('stepToward moves the right distance and never overshoots', () => {
  const p = stepToward(wsp, unionSq, 100);
  near(distanceMeters(wsp, p), 100, 0.5);
  assert.deepEqual(stepToward(wsp, unionSq, 5000), { lat: unionSq.lat, lon: unionSq.lon });
});

test('distances in meters when that is the setting, and a sensible guess before anybody has chosen', () => {
  useUnits('meters');
  try { assert.deepEqual([0, 12, 274, 1000, 1609, 20000].map(formatDistance), ['0 m', '10 m', '275 m', '1.0 km', '1.6 km', '20 km']); } finally { useUnits('feet'); }
  assert.equal(formatDistance(274), '900 ft');
  assert.deepEqual(['en-US', 'en-GB', 'en', '', undefined, 'de-DE', 'en-CA'].map(unitsFor), ['feet', 'feet', 'feet', 'feet', 'feet', 'meters', 'meters']);
});
