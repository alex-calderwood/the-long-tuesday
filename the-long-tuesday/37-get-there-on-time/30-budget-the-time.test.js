import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loopVerdict, MIN_LOOP_SECONDS, margin, walkPace, stopSeconds, slackSeconds, detourCost, allowed, possible, secondsLate, setupVerdict, nextTime, PRIOR_SHARE, BLEND_SECONDS, SLACK_SHARE } from './30-budget-the-time.js';

const MIN = 60;

test('the margin is the larger of 3 minutes and 10% of the time left', () => {
  assert.equal(margin(10 * MIN), 3 * MIN);
  assert.equal(margin(60 * MIN), 6 * MIN);
  assert.equal(margin(0), 3 * MIN);
});

test('before anything is measured the pace is 80% of the setting', () => {
  assert.equal(PRIOR_SHARE, 0.8);
  assert.ok(Math.abs(walkPace({ setting: 1.4, legs: [] }) - 1.12) < 1e-9);
});

test('measured legs count more as they add up: half at 5 minutes, blended on seconds per meter', () => {
  assert.equal(BLEND_SECONDS, 300);
  // 300 s measured at 0.8 m/s against a prior of 1.12 m/s: half and half in seconds per meter
  const v = walkPace({ setting: 1.4, legs: [{ meters: 240, seconds: 300 }] });
  assert.ok(Math.abs(v - 1 / (0.5 / 0.8 + 0.5 / 1.12)) < 1e-9, `${v}`);
  // a long walk at 1.0 m/s ends up close to 1.0
  const long = walkPace({ setting: 3.0, legs: Array.from({ length: 8 }, () => ({ meters: 300, seconds: 300 })) });
  assert.ok(long > 1.0 && long < 1.15, `${long}`);
});

test('slowing down shows at once: the last leg counts if it was slower than the walk so far', () => {
  const steady = [{ meters: 600, seconds: 400 }, { meters: 600, seconds: 400 }];
  const slowed = [...steady, { meters: 300, seconds: 400 }];
  assert.ok(walkPace({ setting: 1.4, legs: slowed }) < walkPace({ setting: 1.4, legs: [...steady, { meters: 600, seconds: 400 }] }) - 0.15);
  // a short hop (under 90 s) is too short to judge alone
  const hop = [...steady, { meters: 10, seconds: 60 }];
  assert.ok(walkPace({ setting: 1.4, legs: hop }) > 1.2);
});

test('a stop costs the spoken text at 2.5 words a second plus 20 s, or the walk\'s own average stop if longer', () => {
  const words = Array.from({ length: 100 }, () => 'word').join(' ');
  assert.equal(stopSeconds(words), 60);
  assert.equal(stopSeconds(words, [90, 110]), 100);
  assert.equal(stopSeconds(words, [30]), 60);
});

test('slack is the time left, less the margin, less the direct walk', () => {
  // 40 minutes left, 1.2 km direct at 1 m/s: 2400 - 240 - 1200
  assert.equal(slackSeconds({ left: 40 * MIN, direct: 1200, v: 1 }), 960);
});

test('a place costs its detour plus its stop, and it fits only inside the ellipse', () => {
  // here to X 400 m, X to D 1000 m, here to D 1200 m: 200 m detour at 1 m/s plus a 60 s stop
  const c = detourCost({ toX: 400, xToD: 1000, direct: 1200, v: 1, stop: 60 });
  assert.equal(c, 260);
  assert.equal(possible(c, 300), true);
  assert.equal(possible(c, 250), false);
});

test('one leg may use at most half the slack, so the slack lasts several legs', () => {
  assert.equal(SLACK_SHARE, 0.5);
  assert.equal(allowed(260, 600), true);
  assert.equal(allowed(260, 500), false); // possible, but it would spend more than half
  assert.equal(allowed(0, 0), false); // no slack at all: nothing but the destination
});

test('as slack shrinks, only places near the line to the destination stay', () => {
  // here (0,0), destination 1200 m east. Places 400 m away in four directions, stop 60 s, 1 m/s.
  const dirs = { east: { toX: 400, xToD: 800 }, north: { toX: 400, xToD: Math.hypot(1200, 400) }, west: { toX: 400, xToD: 1600 }, northeast: { toX: 400, xToD: Math.hypot(1200 - 283, 283) } };
  const ok = (slack) => Object.entries(dirs).filter(([, d]) => allowed(detourCost({ ...d, direct: 1200, v: 1, stop: 60 }), slack)).map(([k]) => k).sort();
  assert.deepEqual(ok(3000), ['east', 'north', 'northeast', 'west']);
  assert.deepEqual(ok(1200), ['east', 'north', 'northeast']);
  assert.deepEqual(ok(500), ['east', 'northeast']);
  assert.deepEqual(ok(300), ['east']);
  assert.deepEqual(ok(100), []);
});

test('late is when even going direct, with no margin, misses the time', () => {
  assert.equal(secondsLate({ left: 600, direct: 500, v: 1 }), -100);
  assert.equal(secondsLate({ left: 600, direct: 840, v: 1 }), 240);
});

test('setup: enough time, tight, can\'t make it, and the time window', () => {
  // the phone's own clock and time zone
  const now = new Date(2026, 11, 18, 18, 0).getTime();
  const at = (hhmm) => nextTime(hhmm, now);
  assert.equal(at('18:30') - now, 30 * MIN * 1000);
  // 00:30 typed at 23:40 is 50 minutes away, after midnight
  const late = new Date(2026, 11, 18, 23, 40).getTime();
  assert.equal(nextTime('00:30', late) - late, 50 * MIN * 1000);
  // 1.2 km direct at a 1.4 m/s setting (1.12 planned): 1071 s
  const ok = setupVerdict({ now, by: at('18:45'), direct: 1200, setting: 1.4 });
  assert.equal(ok.kind, 'ok');
  assert.equal(Math.round(ok.spare / 60), 27);
  const tight = setupVerdict({ now, by: at('18:20'), direct: 1200, setting: 1.4 });
  assert.equal(tight.kind, 'tight'); // makes it direct, but the margin eats the rest
  const no = setupVerdict({ now, by: at('18:10'), direct: 1200, setting: 1.4 });
  assert.equal(no.kind, 'late');
  assert.equal(no.arrive, now + Math.round(1200 / 1.12) * 1000);
  assert.equal(setupVerdict({ now, by: at('17:59'), direct: 1200, setting: 1.4 }).kind, 'window'); // tomorrow: too far off
  assert.equal(setupVerdict({ now, by: at('21:30'), direct: 1200, setting: 1.4 }).kind, 'window'); // more than 3 hours
  // Too close for the time asked, or standing there: not a dead end but a loop.
  assert.equal(setupVerdict({ now, by: at('18:30'), direct: 30, setting: 1.4 }).kind, 'loop');
  assert.equal(setupVerdict({ now, by: at('18:05'), direct: 30, setting: 1.4 }).kind, 'short');
  assert.equal(setupVerdict({ now, by: at('18:30'), direct: Infinity, setting: 1.4 }).kind, 'far');
  assert.equal(setupVerdict({ now, by: at('20:30'), direct: 9000, straight: 8100, setting: 3 }).kind, 'far'); // more than 8 km away
  assert.equal(nextTime('nonsense', now), null);
});

test('a time with no destination is a loop back to where the run starts; too short or too far off is said plainly', () => {
  assert.equal(MIN_LOOP_SECONDS, 10 * MIN);
  const now = new Date(2026, 11, 18, 18, 0).getTime();
  const at = (hhmm) => nextTime(hhmm, now);
  assert.equal(loopVerdict({ now, by: at('18:30') }).kind, 'loop');
  assert.ok(loopVerdict({ now, by: at('18:30') }).left > 29 * MIN);
  assert.equal(loopVerdict({ now, by: at('18:05') }).kind, 'short');
  assert.equal(loopVerdict({ now, by: at('21:30') }).kind, 'window');
  assert.equal(loopVerdict({ now, by: null }).kind, 'window');
});
