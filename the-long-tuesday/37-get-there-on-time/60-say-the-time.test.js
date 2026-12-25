import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripLine, verdictLine, sayLate, sayStraight, clockText } from './60-say-the-time.js';
import { setupVerdict, nextTime } from './30-budget-the-time.js';

const now = new Date(2026, 11, 18, 18, 0).getTime();

test('the walking line: where to, by when, minutes to spare or late', () => {
  const by = nextTime('18:30', now);
  assert.equal(clockText(by), '6:30');
  assert.equal(tripLine({ name: 'Union Square', by, spare: 12 * 60 + 10 }), 'To Union Square by 6:30, with 12 minutes to spare.');
  assert.equal(tripLine({ name: 'Union Square', by, spare: -4 * 60 }), 'To Union Square by 6:30, and you are 4 minutes late.');
  assert.equal(tripLine({ name: 'Union Square', by, spare: -10 }), 'To Union Square by 6:30, and you are 1 minute late.');
});

test('out loud: as few words as possible', () => {
  assert.equal(sayLate('Union Square', 61), 'Straight to Union Square. 1 minute late.');
  assert.equal(sayLate('Union Square', 240), 'Straight to Union Square. 4 minutes late.');
  assert.equal(sayStraight('Union Square'), 'Straight to Union Square.');
});

test('setup verdicts, one line each', () => {
  const v = (hhmm, direct, more = {}) => { const by = nextTime(hhmm, now); return verdictLine(setupVerdict({ now, by, direct, setting: 1.4, ...more }), by); };
  assert.equal(v('18:45', 1200), 'It is 18 minutes straight there, with 27 to spare.');
  assert.equal(v('18:10', 1200), "Can't make 6:10. Straight there: 6:18.");
  assert.equal(v('17:00', 1200), 'Pick a time in the next 3 hours.');
  assert.equal(v('18:30', 9000, { straight: 8500 }), 'Too far to walk.');
  assert.equal(v('18:30', 20), 'A loop that brings you back by 6:30, in 30 minutes.');
  assert.equal(v('18:05', 20), 'That is too little time for a loop.');
});
