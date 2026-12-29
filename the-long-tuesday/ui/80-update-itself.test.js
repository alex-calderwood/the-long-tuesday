import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeUpdater, isSafeMoment } from './80-update-itself.js';

const rig = (versions, safeNow = true) => {
  const calls = { save: 0, reload: 0 }; let i = 0; let ok = safeNow;
  const u = makeUpdater({
    fetchVersion: async () => { const v = versions[Math.min(i++, versions.length - 1)]; if (v instanceof Error) throw v; return v; },
    safe: () => ok, save: () => calls.save++, reload: () => calls.reload++,
  });
  return { u, calls, setSafe: (s) => { ok = s; } };
};

test('same version: nothing happens', async () => {
  const { u, calls } = rig([{ id: 'a' }, { id: 'a' }]);
  await u.start();
  assert.equal(await u.check(), 'same'); assert.equal(calls.reload, 0);
});
test('a fetch failure does nothing', async () => {
  const { u, calls } = rig([{ id: 'a' }, new Error('offline')]);
  await u.start();
  assert.equal(await u.check(), 'failed'); assert.equal(calls.reload, 0);
});
test('a new version at a safe moment saves, then reloads', async () => {
  const { u, calls } = rig([{ id: 'a' }, { id: 'b' }]);
  await u.start();
  assert.equal(await u.check(), 'reloading'); assert.deepEqual(calls, { save: 1, reload: 1 });
});
test('a new version mid-leg waits, and reloads once it is safe', async () => {
  const { u, calls, setSafe } = rig([{ id: 'a' }, { id: 'b' }], false);
  await u.start();
  assert.equal(await u.check(), 'waiting'); assert.equal(calls.reload, 0);
  assert.equal(u.tryReload(), 'waiting');
  setSafe(true);
  assert.equal(u.tryReload(), 'reloading'); assert.equal(calls.reload, 1);
});
test('a waiting update survives an offline check', async () => {
  const { u, calls, setSafe } = rig([{ id: 'a' }, { id: 'b' }, new Error('offline')], false);
  await u.start(); await u.check(); setSafe(true);
  assert.equal(await u.check(), 'reloading'); assert.equal(calls.reload, 1);
});
test('safe moments: resting screens, choose before walking; never mid-stretch, mid-walk or mid-speech', () => {
  for (const screen of ['home', 'menu', 'settings', 'stepLocation', 'stepAddress', 'stepPace']) assert.equal(isSafeMoment({ screen }), true);
  for (const screen of ['found', 'ended']) assert.equal(isSafeMoment({ screen }), false, 'a page is never reloaded under somebody reading a scene');
  assert.equal(isSafeMoment({ screen: 'choose', walkingFix: false }), true);
  assert.equal(isSafeMoment({ screen: 'choose', walkingFix: true }), false);
  for (const screen of ['effort', 'report', 'combine']) assert.equal(isSafeMoment({ screen }), false);
  assert.equal(isSafeMoment({ screen: 'menu', speaking: true }), false);
  assert.equal(isSafeMoment({ screen: 'menu', busy: true }), false);
});
