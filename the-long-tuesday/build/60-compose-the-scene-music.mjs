// Writes the music of a Sighting and a scene as a WAV file: slow plucked notes over soft chords, in the key of the walking music, so that one can fade
// into the other. Every sound is worked out here, and the same run always gives the same piece. Only needed when the piece is changed (on a Mac):
//   node build/60-compose-the-scene-music.mjs /tmp/quiet-corner.wav && afconvert -f m4af -d aac -b 64000 /tmp/quiet-corner.wav ui/music/quiet-corner.m4a
import { writeFileSync } from 'node:fs';

const RATE = 44100, SECONDS = 96, N = RATE * SECONDS, BAR = 6; // a beat is a second, and a bar has six
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let seed = 20261226;
const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pads = new Float64Array(N), plucks = new Float64Array(N);

// Sounds that run over the end go on at the beginning, so the piece has no seam.
function add(to, at, seconds, sound) { const from = Math.round(at * RATE); for (let i = 0; i < seconds * RATE; i++) to[(from + i) % N] += sound(i / RATE); }
const wave = (f, t) => Math.sin(2 * Math.PI * f * t);
function pluck(at, midi, level) {
  const f = hz(midi), long = midi < 55 ? 3.2 : 2.2;
  add(plucks, at, long * 3, (t) => level * Math.min(1, t / 0.006) * (wave(f, t) * Math.exp(-t / long) + 0.32 * wave(2 * f, t) * Math.exp(-t / (long * 0.45)) + 0.1 * wave(3.93 * f, t) * Math.exp(-t / 0.16)));
}
function chord(at, seconds, notes) {
  const rise = 3.5, whole = seconds + rise;
  for (const n of notes) for (const off of [-0.05, 0.04]) { const f = hz(n + off), lag = chance() * 6; add(pads, at, whole, (t) => 0.05 * Math.sin((Math.PI / 2) * Math.min(1, t / rise)) ** 2 * Math.sin((Math.PI / 2) * Math.min(1, (whole - t) / rise)) ** 2 * (1 + 0.15 * wave(0.11, t + lag)) * (wave(f, t + lag) + 0.22 * wave(2 * f, t + lag) + 0.07 * wave(3 * f, t + lag))); }
}

// [bass, the soft chord, the notes the plucked line may use]: two bars each.
const CHORDS = [
  [40, [52, 59, 66], [64, 67, 71, 74, 78]], [48, [55, 59, 64], [64, 67, 71, 74, 76]], [47, [55, 62, 67], [62, 67, 69, 74, 79]], [45, [52, 60, 67], [64, 67, 69, 71, 76]],
  [40, [55, 59, 66], [66, 71, 74, 76, 79]], [48, [52, 59, 66], [64, 66, 71, 74, 78]], [50, [57, 62, 64], [62, 66, 69, 76, 78]], [47, [54, 57, 62], [62, 66, 69, 71, 74]],
];
const FIGURES = [[0, 1.5, 3, 4], [0, 2, 3.5], [0.5, 1.5, 3, 4.5], [0, 1, 3], [1, 2.5, 4], [0, 1.5, 2, 4.5]];
CHORDS.forEach(([bass, soft, line], c) => {
  const start = c * BAR * 2;
  chord(start, BAR * 2, soft);
  let i = Math.floor(chance() * line.length);
  for (let bar = 0; bar < 2; bar++) {
    const at = start + bar * BAR;
    pluck(at, bass + (bar ? 7 : 0), 0.3); pluck(at + 3, bass + 12, 0.12);
    for (const beat of FIGURES[Math.floor(chance() * FIGURES.length)]) {
      i = Math.min(line.length - 1, Math.max(0, i + [-2, -1, -1, 1, 1, 2][Math.floor(chance() * 6)]));
      pluck(at + beat + chance() * 0.03, line[i], 0.17 + 0.07 * chance());
    }
  }
});

// A soft room. It goes around twice and keeps the second time, so the end of the piece is still heard at its beginning.
function room(dry) {
  const combs = [[1687, 0.86], [1931, 0.85], [2203, 0.84], [2473, 0.83]].map(([n, g]) => ({ line: new Float64Array(n), i: 0, g, low: 0 })), passes = [556, 225].map((n) => ({ line: new Float64Array(n), i: 0 })), out = new Float64Array(N);
  for (let k = 0; k < N * 2; k++) {
    let y = 0;
    for (const c of combs) { const was = c.line[c.i]; c.low = 0.55 * c.low + 0.45 * was; c.line[c.i] = dry[k % N] + c.g * c.low; c.i = (c.i + 1) % c.line.length; y += was / 4; }
    for (const p of passes) { const was = p.line[p.i], x = y + 0.5 * was; p.line[p.i] = x; p.i = (p.i + 1) % p.line.length; y = was - 0.5 * x; }
    out[k % N] = y;
  }
  return out;
}
const dry = pads.map((x, i) => x * 0.6 + plucks[i]), wet = room(dry), mix = dry.map((x, i) => x + 0.55 * wet[i]);
const top = mix.reduce((m, x) => Math.max(m, Math.abs(x)), 0), length = N + RATE; // a second more than the loop, like the other file
const wav = Buffer.alloc(44 + length * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(length * 2, 40);
for (let i = 0; i < length; i++) wav.writeInt16LE(Math.round((mix[i % N] / top) * 0.9 * 32767), 44 + i * 2);
writeFileSync(process.argv[2], wav);
