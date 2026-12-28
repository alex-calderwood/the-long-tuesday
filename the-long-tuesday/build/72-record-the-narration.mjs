// npm run narrate: record what has no recording yet, each line in the voice of whoever reads its arc, into narration/, and throw out recordings
// that are no longer used.
//   -- --list   only say what is missing.     -- --part   use what is recorded so far, and record nothing.
// Nothing is played. It needs a Mac, and Kokoro, which build/README.md says how to install. Nothing is sent anywhere.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readStory } from '../check/10-read-the-writing.js';
import { RiTa } from '../language/rita.js';
import { READERS } from '../ui/22-find-the-recording.js';
import { listTheNarration } from './70-list-the-narration.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(root, 'narration');
const VOICES = { michael: 'am_michael', fable: 'bm_fable' };
const AT_ONCE = 8; // programs side by side, each on two cores
const tools = process.env.VOICE_TOOLS || join(homedir(), '.cache', 'long-tuesday-voices');
const python = join(tools, 'venv', 'bin', 'python');

const lines = listTheNarration(readStory(join(root, 'story')), RiTa);
const recorded = (id) => new Set(existsSync(join(out, id)) ? readdirSync(join(out, id)).filter((f) => f.endsWith('.m4a')).map((f) => f.slice(0, -4)) : []);
const partOf = (id) => lines.filter((l) => l.reader === id);
const missing = (id) => { const have = recorded(id); return partOf(id).filter((l) => !have.has(l.name)); };

// The game reads this list to know what there is: a line's name, and which of the two reads it.
function writeTheList() {
  const have = Object.fromEntries(READERS.map((r) => [r.id, recorded(r.id)])), there = lines.filter((l) => have[l.reader].has(l.name));
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'lines.json'), JSON.stringify({ lines: Object.fromEntries(there.map((l) => [l.name, READERS.findIndex((r) => r.id === l.reader)])) }));
  return there.length;
}
function record(id, part, tell) {
  return new Promise((done, fail) => {
    const p = spawn(python, ['-W', 'ignore', join(here, '74-read-it-aloud.py')], { env: { ...process.env, HF_HOME: join(tools, 'models'), HF_HUB_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1', OMP_NUM_THREADS: '2' } });
    let wrong = '';
    p.stdout.on('data', (d) => { for (const _ of String(d).matchAll(/^ok /gm)) tell(); });
    p.stderr.on('data', (d) => { wrong = (wrong + d).slice(-2000); });
    p.on('error', fail);
    p.on('close', (code) => (code ? fail(new Error(wrong || `stopped with ${code}`)) : done()));
    p.stdin.end(JSON.stringify({ out: join(out, id), voice: VOICES[id], lines: part }));
  });
}

const arg = process.argv.slice(2), left = READERS.map((r) => ({ ...r, lines: missing(r.id) }));
for (const r of left) console.log(`${r.name}: ${partOf(r.id).length - r.lines.length} of ${partOf(r.id).length} recorded.`);
if (arg.includes('--list')) { for (const l of left.flatMap((r) => r.lines)) console.log(`  ${l.text}`); process.exit(0); }
if (!arg.includes('--part')) {
  if (left.some((r) => r.lines.length) && !existsSync(python)) { console.error(`Kokoro is not installed at ${tools}. build/README.md says how.`); process.exit(1); }
  for (const r of left) {
    mkdirSync(join(out, r.id), { recursive: true });
    // Dealt out longest first, so that all the programs end at about the same time.
    const sorted = [...r.lines].sort((a, b) => b.text.length - a.text.length), n = Math.min(AT_ONCE, Math.ceil(sorted.length / 8));
    let done = 0;
    await Promise.all(Array.from({ length: n }, (_, i) => record(r.id, sorted.filter((_, j) => j % n === i), () => { done += 1; if (done % 50 === 0) console.log(`${r.name}: ${done} of ${sorted.length}`); })));
    const used = new Set(partOf(r.id).map((l) => l.name));
    for (const old of recorded(r.id)) if (!used.has(old)) rmSync(join(out, r.id, `${old}.m4a`));
  }
}
console.log(`${writeTheList()} of ${lines.length} passages can be played.`);
