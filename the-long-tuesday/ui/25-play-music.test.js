import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { makeMusic, LOOP_SECONDS, LOUD, UNDER_VOICE } from './25-play-music.js';

const rig = ({ ok = true } = {}) => {
  const log = { contexts: 0, asked: 0, started: 0, level: null, source: null, ctx: null, ok };
  class Context {
    constructor() { log.contexts++; log.ctx = this; this.state = 'suspended'; this.currentTime = 0; }
    createGain() { return { gain: { value: 0, setTargetAtTime: (v) => { log.level = v; } }, connect() {} }; }
    createBufferSource() { return (log.source = { connect() {}, start() { log.started++; } }); }
    async decodeAudioData() { return {}; }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
  }
  const music = makeMusic({ Context, fetchFn: async () => { log.asked++; return { ok: log.ok, arrayBuffer: async () => new ArrayBuffer(8) }; } });
  return { log, music };
};

test('it is on to begin with, and nothing is fetched or played before the first tap', async () => {
  const { log, music } = rig();
  assert.ok(music.isOn());
  await music.setOn(true);
  assert.deepEqual([log.contexts, log.asked], [0, 0]);
  await music.tap();
  assert.deepEqual([log.asked, log.started, log.level, log.ctx.state], [1, 1, LOUD, 'running']);
  assert.equal(log.source.loopEnd - log.source.loopStart, LOOP_SECONDS);
  await music.tap(); await music.tap();
  assert.equal(log.started, 1, 'one loop, however many taps');
});
test('the sound can be opened before the first tap, so that the tap does not wait for it, and it stays silent', async () => {
  const { log, music } = rig();
  music.ready();
  assert.deepEqual([log.contexts, log.asked, log.level, log.ctx.state], [1, 0, null, 'suspended']);
  music.hide(true); music.hide(false); music.underVoice(false);
  assert.equal(log.ctx.state, 'suspended');
  await music.tap();
  assert.deepEqual([log.contexts, log.started, log.ctx.state], [1, 1, 'running']);
  const off = rig(); off.music.setOn(false); off.music.ready(); assert.equal(off.log.contexts, 0);
});
test('turned off, it never fetches the file; turned on again, it plays', async () => {
  const { log, music } = rig();
  music.setOn(false); await music.tap();
  assert.equal(log.asked, 0);
  await music.setOn(true);
  assert.equal(log.started, 1);
  music.setOn(false);
  assert.deepEqual([log.level, log.ctx.state], [0, 'suspended']);
});
test('it goes down under the voice, and stops while the page is hidden', async () => {
  const { log, music } = rig();
  await music.tap();
  music.underVoice(true); assert.equal(log.level, UNDER_VOICE);
  music.underVoice(false); assert.equal(log.level, LOUD);
  music.hide(true); assert.equal(log.ctx.state, 'suspended');
  music.hide(false); assert.equal(log.ctx.state, 'running');
});
test('a file that does not come is asked for again at the next tap, and a browser with no Web Audio is silent', async () => {
  const { log, music } = rig({ ok: false });
  await music.tap(); log.ok = true; await music.tap();
  assert.deepEqual([log.asked, log.started], [2, 1]);
  assert.equal(makeMusic({ Context: null }).tap(), null);
});
test('the file is small enough for a phone', () => assert.ok(statSync(new URL('./music/endless-moons.m4a', import.meta.url)).size < 1.5e6));
