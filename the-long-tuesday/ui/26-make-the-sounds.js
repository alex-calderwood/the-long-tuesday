// The two sounds the pages make: a low swoosh that goes with the picture when one page moves to the next, and a soft press under a button.
// Both are made here out of noise and one low tone, so there is nothing to load. They are quieter than the voice and never play on their own:
// no movement, no swoosh.
import { COVER_MS, REVEAL_MS } from './55-move-between-screens.js';

export const SWOOSH_SECONDS = (COVER_MS + REVEAL_MS) / 1000;
export const SOUND_LEVEL = 0.5, SOUND_UNDER_VOICE = 0.2;
const REST_AFTER = 20000; // with nothing pressed for this long the phone's sound is let go of

// Two seconds of soft noise: the high end is already taken off, as wind has it.
export function makeNoise(ctx) {
  const n = Math.round(ctx.sampleRate * 2), buffer = ctx.createBuffer(1, n, ctx.sampleRate), d = buffer.getChannelData(0);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.97 * a + 0.03 * w; b = 0.8 * b + 0.2 * w; d[i] = a * 3 + b * 0.35; }
  return buffer;
}

// Loudness that swells and falls without a corner in it. A phone's speaker plays nothing much under 300 Hz, so the air is kept above that.
const SWELL = Float32Array.from({ length: 65 }, (_, i) => Math.sin(Math.PI * (i / 64) ** 0.85) ** 1.5);

// One breath of air: it swells and falls, its pitch rises and falls with it, and it crosses from one ear to the other.
function breath(ctx, out, noise, { at, length, low, high, level, from, to, sharp = 1.1 }) {
  const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), soft = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
  const top = at + length * 0.45, end = at + length;
  source.buffer = noise; source.loop = true;
  band.type = 'bandpass'; band.Q.value = sharp;
  band.frequency.setValueAtTime(low, at); band.frequency.exponentialRampToValueAtTime(high, top); band.frequency.exponentialRampToValueAtTime(low * 0.8, end);
  soft.type = 'lowpass'; soft.frequency.value = 2600;
  gain.gain.setValueCurveAtTime(SWELL.map((x) => x * level), at, length);
  pan.pan.setValueAtTime(from, at); pan.pan.linearRampToValueAtTime(to, end);
  source.connect(band); band.connect(soft); soft.connect(gain); gain.connect(pan); pan.connect(out);
  source.start(at, Math.random()); source.stop(end + 0.02);
}
// A low tone that is felt more than heard.
function hum(ctx, out, { at, length, from, to, level, rise = 0.4 }) {
  const tone = ctx.createOscillator(), gain = ctx.createGain(), end = at + length;
  tone.type = 'triangle'; // with a little above the tone itself, for small speakers
  tone.frequency.setValueAtTime(from, at); tone.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(level, at + length * rise); gain.gain.exponentialRampToValueAtTime(0.0001, end);
  tone.connect(gain); gain.connect(out); tone.start(at); tone.stop(end + 0.02);
}

// Each kind of movement (55) has its own: one long breath for the wipe, three that overlap for the boxes, six light ones for the blinds, and
// a slower, deeper one for the slide. Going back crosses the other way, as the picture does.
export function playSwoosh(ctx, out, noise, kind, back = false, at = ctx.currentTime) {
  const side = back ? -1 : 1, T = SWOOSH_SECONDS;
  const air = (o) => breath(ctx, out, noise, { from: -0.7 * side, to: 0.7 * side, ...o });
  if (kind === 'boxes') for (let i = 0; i < 3; i++) air({ at: at + i * T * 0.17, length: T * 0.62, low: 300 + 60 * i, high: 900 + 260 * i, level: 0.62 });
  else if (kind === 'blinds') for (let i = 0; i < 6; i++) { const x = (-0.7 + 0.28 * i) * side; air({ at: at + i * T * 0.1, length: T * 0.44, low: 380, high: 1500, level: 0.55, from: x, to: x }); }
  else if (kind === 'slide') air({ at, length: T, low: 240, high: 900, level: 1 });
  else air({ at, length: T, low: 300, high: 1400, level: 1 });
  hum(ctx, out, { at, length: T * 0.9, from: kind === 'slide' ? 74 : 92, to: 48, level: 0.2 });
}

// A button going down and coming up again, like a good key: a short low knock, then a lighter one.
export function playPress(ctx, out, noise, at = ctx.currentTime) {
  hum(ctx, out, { at, length: 0.09, from: 340, to: 150, level: 0.4, rise: 0.05 });
  breath(ctx, out, noise, { at, length: 0.022, low: 900, high: 1700, level: 0.8, from: 0, to: 0, sharp: 0.7 });
  hum(ctx, out, { at: at + 0.075, length: 0.05, from: 460, to: 300, level: 0.12, rise: 0.06 });
}

export function makeSounds({ Context = globalThis.AudioContext || globalThis.webkitAudioContext, later = setTimeout, never = clearTimeout } = {}) {
  let on = true, hidden = false, under = false, tapped = false, ctx = null, out = null, noise = null, rest = null;
  const open = () => { if (!ctx) { ctx = new Context(); out = ctx.createGain(); out.gain.value = SOUND_LEVEL; out.connect(ctx.destination); noise = makeNoise(ctx); } };
  const sleep = () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
  const play = (what) => {
    if (!Context || !on || hidden || !tapped) return;
    open();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    what();
    never(rest); rest = later(sleep, REST_AFTER);
  };
  return {
    // Before the first tap, because opening the sound holds the page up (25).
    ready() { if (Context && on) { open(); sleep(); } },
    tap() { tapped = true; }, // a browser allows no sound before one
    press() { play(() => playPress(ctx, out, noise)); },
    swoosh(kind, back) { play(() => playSwoosh(ctx, out, noise, kind, back)); },
    isOn: () => on,
    setOn(x) { on = !!x; if (!on) sleep(); },
    hide(x) { hidden = !!x; if (hidden) sleep(); },
    underVoice(x) { if (under === !!x) return; under = !!x; if (out) out.gain.setTargetAtTime(under ? SOUND_UNDER_VOICE : SOUND_LEVEL, ctx.currentTime, 0.1); },
  };
}
