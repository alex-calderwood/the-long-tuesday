import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inBand, PACES, perKm } from './30-feel-the-pace.js';

test('at or above the target speed counts as holding the pace', () => {
  assert.equal(inBand(2.2, 2.2, 1), true);
  assert.equal(inBand(3.1, 2.2, 1), true);
  assert.equal(inBand(2.1, 2.2, 1), false);
});
test('no speed reading, or an old one, does not count', () => {
  assert.equal(inBand(null, 2.2, 1), false);
  assert.equal(inBand(undefined, 2.2, 1), false);
  assert.equal(inBand(3, 2.2, 15), false);
});
test('three paces, slowest first, each with a words-and-minutes label', () => {
  assert.equal(PACES.length, 3);
  assert.ok(PACES[0].speed < PACES[1].speed && PACES[1].speed < PACES[2].speed);
  assert.equal(perKm(2.2), '7:35');
  assert.equal(perKm(3), '5:33');
});

// ---- asking for location ----
import { watchSpeed, INSTANT_MS, LOCATION_WORDS, locationSteps, browserKind } from './30-feel-the-pace.js';

// A fake phone: you decide what it does and when. Time only moves when you say so.
function fakePhone({ permission = 'prompt', secure = true, hasGeo = true, hasPermissionsApi = true } = {}) {
  const phone = { calls: 0, clock: 1000, watchers: [], cleared: [] };
  phone.env = {
    isSecureContext: secure,
    now: () => phone.clock,
    permissions: hasPermissionsApi ? { query: async () => ({ state: permission }) } : undefined,
    geolocation: hasGeo ? {
      watchPosition(ok, err) { phone.calls += 1; phone.watchers.push({ ok, err }); return phone.watchers.length; },
      clearWatch(id) { phone.cleared.push(id); },
    } : undefined,
  };
  phone.fix = (speed = null) => phone.watchers[0].ok({ coords: { speed } });
  phone.fail = (code) => phone.watchers[0].err({ code });
  return phone;
}
const run = (phone) => {
  const log = { states: [], speeds: [] };
  const stop = watchSpeed((speed, at) => log.speeds.push(speed), (s) => log.states.push(s), phone.env);
  return { log, stop };
};
const settle = () => new Promise((r) => setTimeout(r, 0));

test('nothing asks for location until watchSpeed is called, and then it asks exactly once, right away', () => {
  const phone = fakePhone();
  assert.equal(phone.calls, 0);
  const { log } = run(phone);
  assert.equal(phone.calls, 1, 'the first call happens in the same breath as the tap, not after an await');
  assert.deepEqual(log.states, ['asking']);
});

test('granted: a first reading means location is on, and speeds are passed along', () => {
  const phone = fakePhone();
  const { log } = run(phone);
  phone.fix(null); phone.fix(2.4);
  assert.deepEqual(log.states, ['asking', 'granted', 'granted']);
  assert.deepEqual(log.speeds, [null, 2.4]);
});

test('denied after a prompt the player saw (it took a while): declined', async () => {
  const phone = fakePhone({ permission: 'prompt' });
  const { log } = run(phone);
  phone.clock += 4000;
  phone.fail(1);
  await settle();
  assert.equal(log.states.at(-1), 'declined');
});

test('denied at once, with no time for a prompt to be shown: blocked (remembered, or the phone said no)', async () => {
  const phone = fakePhone({ permission: 'prompt' });
  const { log } = run(phone);
  phone.clock += INSTANT_MS - 1;
  phone.fail(1);
  await settle();
  assert.equal(log.states.at(-1), 'blocked');
});

test('denied when the browser already says it is denied: blocked, even if the answer was slow', async () => {
  const phone = fakePhone({ permission: 'denied' });
  const { log } = run(phone);
  phone.clock += 5000;
  phone.fail(1);
  await settle();
  assert.equal(log.states.at(-1), 'blocked');
});

test('old Safari with no permissions API still tells the two denials apart by timing', async () => {
  const quick = fakePhone({ hasPermissionsApi: false });
  const a = run(quick); quick.clock += 50; quick.fail(1); await settle();
  assert.equal(a.log.states.at(-1), 'blocked');
  const slow = fakePhone({ hasPermissionsApi: false });
  const b = run(slow); slow.clock += 6000; slow.fail(1); await settle();
  assert.equal(b.log.states.at(-1), 'declined');
});

test('a permissions API that throws is ignored', async () => {
  const phone = fakePhone();
  phone.env.permissions = { query: async () => { throw new TypeError('not supported'); } };
  const { log } = run(phone);
  phone.clock += 5000; phone.fail(1); await settle();
  assert.equal(log.states.at(-1), 'declined');
});

test('unavailable (code 2) and timeout (code 3) are their own states', async () => {
  const p2 = fakePhone(); const a = run(p2); p2.fail(2); await settle();
  assert.equal(a.log.states.at(-1), 'unavailable');
  const p3 = fakePhone(); const b = run(p3); p3.fail(3); await settle();
  assert.equal(b.log.states.at(-1), 'timeout');
});

test('no geolocation at all, or an insecure page, never calls anything and says why', () => {
  const none = fakePhone({ hasGeo: false }); const a = run(none);
  assert.deepEqual(a.log.states, ['unsupported']);
  const http = fakePhone({ secure: false }); const b = run(http);
  assert.deepEqual(b.log.states, ['insecure']);
  assert.equal(http.calls, 0);
});

test('stopping clears the watch', () => {
  const phone = fakePhone();
  const { stop } = run(phone);
  stop();
  assert.deepEqual(phone.cleared, [1]);
});

test('every state has plain words, and none of them is just "refused"', () => {
  for (const s of ['asking', 'granted', 'declined', 'blocked', 'unavailable', 'timeout', 'insecure', 'unsupported']) {
    assert.ok(LOCATION_WORDS[s] && LOCATION_WORDS[s].length > 25, s);
    assert.doesNotMatch(LOCATION_WORDS[s], /refused/i, s);
  }
});

test('the blocked words say exactly where to turn location on, for Safari and for Chrome on iPhone', () => {
  const safari = locationSteps('blocked', 'safari').join(' ');
  assert.match(safari, /Settings > Privacy & Security > Location Services > Safari Websites > While Using/);
  assert.match(safari, /aA/);
  assert.match(safari, /Website Settings > Location/);
  const chrome = locationSteps('blocked', 'chrome').join(' ');
  assert.match(chrome, /Settings > Privacy & Security > Location Services > Chrome > While Using/);
  assert.deepEqual(locationSteps('granted', 'safari'), []);
});

test('Chrome on iPhone is told apart from Safari by its user agent', () => {
  assert.equal(browserKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1'), 'chrome');
  assert.equal(browserKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Version/17.2 Mobile/15E148 Safari/604.1'), 'safari');
  assert.equal(browserKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0 Safari/537.36'), 'other');
  assert.equal(browserKind(undefined), 'other');
  assert.match(locationSteps('blocked', 'other').join(' '), /Location to Allow/);
});
