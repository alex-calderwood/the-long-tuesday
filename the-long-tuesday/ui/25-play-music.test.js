import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { makeMusic, MUSIC_URL, SCENE_URL, SCENE_SECONDS, LOOP_SECONDS, LOUD, UNDER_VOICE } from './25-play-music.js';

const rig = ({ ok = true } = {}) => {
  const log = { contexts: 0, asked: [], started: 0, gains: [], sources: [], ctx: null, ok, get level() { return log.gains[0] ? log.gains[0].to : null; } };
  class Context {
    constructor() { log.contexts++; log.ctx = this; this.state = 'suspended'; this.currentTime = 0; }
    createGain() { const g = { to: null, gain: { value: 0, setTargetAtTime: (v) => { g.to = v; } }, connect() {} }; log.gains.push(g); return g; }
    createBufferSource() { const s = { connect() {}, start() { log.started++; }, stop() { s.stopped = true; } }; log.sources.push(s); return s; }
    async decodeAudioData() { return {}; }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
  }
  const music = makeMusic({ Context, fetchFn: async (url) => { log.asked.push(url); return { ok: typeof log.ok === 'function' ? log.ok(url) : log.ok, arrayBuffer: async () => new ArrayBuffer(8) }; } });
  return { log, music };
};

test('it is on to begin with, and nothing is fetched or played before the first tap', async () => {
  const { log, music } = rig();
  assert.ok(music.isOn());
  await music.setOn(true);
  assert.deepEqual([log.contexts, log.asked], [0, []]);
  await music.tap();
  assert.deepEqual([log.asked, log.started, log.level, log.ctx.state], [[MUSIC_URL, SCENE_URL], 1, LOUD, 'running']);
  assert.equal(log.sources[0].loopEnd - log.sources[0].loopStart, LOOP_SECONDS);
  await music.tap(); await music.tap();
  assert.equal(log.started, 1, 'one loop, however many taps');
});
test('the sound can be opened before the first tap, so that the tap does not wait for it, and it stays silent', async () => {
  const { log, music } = rig();
  music.ready();
  assert.deepEqual([log.contexts, log.asked, log.level, log.ctx.state], [1, [], null, 'suspended']);
  music.hide(true); music.hide(false); music.underVoice(false);
  assert.equal(log.ctx.state, 'suspended');
  await music.tap();
  assert.deepEqual([log.contexts, log.started, log.ctx.state], [1, 1, 'running']);
  const off = rig(); off.music.setOn(false); off.music.ready(); assert.equal(off.log.contexts, 0);
});
test('turned off, it never fetches the file; turned on again, it plays', async () => {
  const { log, music } = rig();
  music.setOn(false); await music.tap();
  assert.deepEqual(log.asked, []);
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
  assert.deepEqual([log.asked, log.started], [[MUSIC_URL, MUSIC_URL, SCENE_URL], 1]);
  assert.equal(makeMusic({ Context: null }).tap(), null);
});
test('a Sighting and a scene have a piece of their own: it comes in from its beginning, and the walking music comes back after it', async () => {
  const { log, music } = rig();
  await music.tap();
  music.scene(true); music.scene(true);
  const [, walk, scene] = log.gains;
  assert.deepEqual([log.started, scene.to, walk.to, log.level], [2, 1, 0, LOUD]);
  assert.ok(Math.abs(log.sources[1].loopEnd - log.sources[1].loopStart - SCENE_SECONDS) < 1e-9);
  music.scene(false);
  assert.deepEqual([scene.to, walk.to, log.sources[1].stopped, !!log.sources[0].stopped], [0, 1, true, false]);
  music.scene(true); assert.equal(log.started, 3, 'from the beginning again');
});
test('one that is already on the screen when the music starts has its piece too, and without that file the walking music goes on', async () => {
  const early = rig(); early.music.scene(true); await early.music.tap(); assert.equal(early.log.started, 2);
  const { log, music } = rig({ ok: (url) => url === MUSIC_URL });
  await music.tap(); music.scene(true); assert.deepEqual([log.started, log.gains[1].to], [1, null]);
});
test('the files are small enough for a phone', () => { for (const [f, most] of [['endless-moons', 1.5e6], ['quiet-corner', 0.8e6]]) assert.ok(statSync(new URL(`./music/${f}.m4a`, import.meta.url)).size < most); });
