import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripLine, verdictLine, sayLate, sayStraight, clockText } from './60-say-the-time.js';
import { setupVerdict, nextTime } from './30-budget-the-time.js';

const now = new Date(2026, 11, 18, 18, 0).getTime();

test('the walking line: where to, by when, minutes to spare or late', () => {
  const by = nextTime('18:30', now);
  assert.equal(clockText(by), '6:30');
  assert.equal(tripLine({ name: 'Union Square', by, spare: 12 * 60 + 10 }), 'To Union Square by 6:30. 12 min to spare.');
  assert.equal(tripLine({ name: 'Union Square', by, spare: -4 * 60 }), 'To Union Square by 6:30. 4 min late.');
  assert.equal(tripLine({ name: 'Union Square', by, spare: -10 }), 'To Union Square by 6:30. 1 min late.');
});

test('out loud: as few words as possible', () => {
  assert.equal(sayLate('Union Square', 61), 'Straight to Union Square. 1 minute late.');
  assert.equal(sayLate('Union Square', 240), 'Straight to Union Square. 4 minutes late.');
  assert.equal(sayStraight('Union Square'), 'Straight to Union Square.');
});

test('setup verdicts, one line each', () => {
  const v = (hhmm, direct, more = {}) => { const by = nextTime(hhmm, now); return verdictLine(setupVerdict({ now, by, direct, setting: 1.4, ...more }), by); };
  assert.equal(v('18:45', 1200), 'Direct 18 min. 27 to spare.');
  assert.equal(v('18:10', 1200), "Can't make 6:10. Straight there: 6:18.");
  assert.equal(v('17:00', 1200), 'Pick a time in the next 3 hours.');
  assert.equal(v('18:30', 9000, { straight: 8500 }), 'Too far to walk.');
  assert.equal(v('18:30', 20), 'A loop. Back by 6:30. 30 min.');
  assert.equal(v('18:05', 20), 'Too short for a loop.');
});
