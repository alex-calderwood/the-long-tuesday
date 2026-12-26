// npm run dev: build the game, serve it at http://localhost:8787, and build it again and reload the open pages whenever a file is saved.
import { execFile } from 'node:child_process';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FOLDERS = ['story', 'ui', 'engine', 'navigation', 'trip', 'backstage', 'check', 'functions', 'build'];
const FILES = /\.(js|css|html|md|svg|m4a)$/;

// In a process of its own, so that changed code is read again. A story with something missing is not built, and the last good one stays up.
const build = () => new Promise((done) => execFile(process.execPath, [join(root, 'build', '10-bundle-the-game.js')], { env: { ...process.env, LIVE: '1' } }, (err, out, wrong) => {
  console.log(err ? (/^Error: (.*(?:\n  .*)*)/m.exec(wrong) || [0, wrong])[1].replace(/\n    at .*/g, '') : out.trim());
  done(!err);
}));

await build();
const { tellPages } = await import('./20-serve-it-here.js');

let timer = null, building = false, again = false;
async function rebuild() {
  if (building) { again = true; return; }
  building = true;
  const ok = await build();
  building = false;
  if (again) { again = false; rebuild(); } else if (ok) tellPages();
}
for (const f of FOLDERS) watch(join(root, f), { recursive: true }, (_, name) => {
  if (!name || !FILES.test(name) || /\.test\.js$/.test(name)) return;
  clearTimeout(timer); timer = setTimeout(rebuild, 150);
});
