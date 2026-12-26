import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSounds, SOUND_LEVEL, SOUND_UNDER_VOICE, SWOOSH_SECONDS } from './26-make-the-sounds.js';

const rig = () => {
  const log = { contexts: 0, started: [], ctx: null, level: null, rest: null };
  const param = (seen) => ({ value: 0, setValueAtTime(v) { assert.ok(Number.isFinite(v)); }, linearRampToValueAtTime() {}, setValueCurveAtTime(c) { assert.ok(c.every((x) => x >= 0 && x <= 1)); }, exponentialRampToValueAtTime(v) { assert.ok(v > 0, 'an exponential ramp cannot reach zero'); }, setTargetAtTime(v) { if (seen) log.level = v; } });
  const node = (kind) => ({ kind, connect() {}, gain: param(true), frequency: param(), Q: param(), pan: param(), start(at) { this.at = at; }, stop(end) { log.started.push({ kind, at: this.at, end }); } });
  class Context {
    constructor() { log.contexts++; log.ctx = this; this.state = 'suspended'; this.currentTime = 5; this.sampleRate = 100; }
    createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
    createGain() { return node('gain'); } createBiquadFilter() { return node('filter'); } createStereoPanner() { return node('pan'); }
    createBufferSource() { return node('air'); } createOscillator() { return node('tone'); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
  }
  return { log, sounds: makeSounds({ Context, later: (f) => { log.rest = f; return 1; }, never: () => {} }) };
};

test('nothing sounds before the first tap, and turned off nothing sounds at all', () => {
  const { log, sounds } = rig();
  sounds.press(); sounds.swoosh('wipe'); assert.equal(log.contexts, 0);
  sounds.tap(); sounds.press(); assert.ok(log.started.length); assert.equal(log.ctx.state, 'running');
  const n = log.started.length; sounds.setOn(false); sounds.press(); sounds.swoosh('slide');
  assert.equal(log.started.length, n); assert.equal(log.ctx.state, 'suspended'); assert.equal(sounds.isOn(), false);
});
test('a swoosh ends when the picture does, for every kind of movement, and a press is over at once', () => {
  for (const [kind, breaths] of [['wipe', 1], ['boxes', 3], ['blinds', 6], ['slide', 1]]) {
    const { log, sounds } = rig(); sounds.tap(); sounds.swoosh(kind);
    assert.equal(log.started.filter((x) => x.kind === 'air').length, breaths, kind);
    const last = Math.max(...log.started.map((x) => x.end)) - 5; assert.ok(last > SWOOSH_SECONDS * 0.85 && last < SWOOSH_SECONDS + 0.05, `${kind} ${last}`);
  }
  const { log, sounds } = rig(); sounds.tap(); sounds.press(); assert.ok(Math.max(...log.started.map((x) => x.end)) - 5 < 0.2);
});
test('quieter under the voice, silent while the page is hidden, and at rest when nothing has been pressed for a while', () => {
  const { log, sounds } = rig(); sounds.tap(); sounds.press();
  sounds.underVoice(true); assert.equal(log.level, SOUND_UNDER_VOICE); sounds.underVoice(false); assert.equal(log.level, SOUND_LEVEL);
  log.rest(); assert.equal(log.ctx.state, 'suspended'); sounds.press(); assert.equal(log.ctx.state, 'running');
  const n = log.started.length; sounds.hide(true); sounds.press(); assert.equal(log.started.length, n); assert.equal(log.ctx.state, 'suspended');
});
