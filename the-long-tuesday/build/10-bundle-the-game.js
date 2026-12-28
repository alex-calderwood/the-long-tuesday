// Builds dist/: the page, its scripts and the story, ready to serve as plain files.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execSync } from 'node:child_process';
import { constants, existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { readStory } from '../check/10-read-the-writing.js';
import { findTheGaps } from '../check/20-find-the-gaps.js';
import { READERS } from '../ui/22-find-the-recording.js';
import { GAME_NAME } from '../ui/05-name-the-game.js';
import { makeSearchIndex } from '../trip/10-find-the-destination.js';

// Dev mode: the settings link to /admin/. The site is in dev mode for now; make this false to take the link away.
export const DEV_SITE = true;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isCode = (f) => /\.(js|css)$/.test(f) && !/\.test\.js$/.test(f) && !/fixture/.test(f);

function copyFolder(from, to, only) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from)) if (isCode(f) && (!only || only.includes(f))) copyFileSync(join(from, f), join(to, f));
}

export function bundle(outDir = join(root, 'dist'), { story = readStory(join(root, 'story')) } = {}) {
  const r = findTheGaps(story);
  if (r.gaps.length) throw new Error(`the story has ${r.gaps.length} gap(s), so it was not built:\n${r.gaps.map((g) => '  ' + g.what).join('\n')}`);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyFolder(join(root, 'ui'), join(outDir, 'ui'));
  mkdirSync(join(outDir, 'ui', 'music'), { recursive: true });
  for (const f of readdirSync(join(root, 'ui', 'music'))) if (f.endsWith('.m4a')) copyFileSync(join(root, 'ui', 'music', f), join(outDir, 'ui', 'music', f));
  // The recorded voices, if they are there. The game reads with the device's own voice without them.
  const voices = join(root, 'narration');
  if (existsSync(join(voices, 'lines.json'))) {
    for (const { id } of READERS) {
      mkdirSync(join(outDir, 'narration', id), { recursive: true });
      for (const f of readdirSync(join(voices, id))) if (f.endsWith('.m4a')) copyFileSync(join(voices, id, f), join(outDir, 'narration', id, f), constants.COPYFILE_FICLONE);
    }
    copyFileSync(join(voices, 'lines.json'), join(outDir, 'narration', 'lines.json'));
  }
  copyFolder(join(root, 'engine'), join(outDir, 'engine'));
  copyFolder(join(root, 'language'), join(outDir, 'language'));
  copyFileSync(join(root, 'language', 'LICENSES.txt'), join(outDir, 'language', 'LICENSES.txt'));
  copyFolder(join(root, 'navigation'), join(outDir, 'navigation'));
  copyFolder(join(root, 'trip'), join(outDir, 'trip'));
  // The test walk: its code, and its page at /admin/.
  copyFolder(join(root, 'backstage'), join(outDir, 'backstage'));
  mkdirSync(join(outDir, 'admin'), { recursive: true });
  writeFileSync(join(outDir, 'admin', 'index.html'), readFileSync(join(root, 'backstage', 'index.html'), 'utf8'));
  copyFileSync(join(root, 'story', 'HOW-TO-WRITE.md'), join(outDir, 'HOW-TO-WRITE.md'));
  // The map tiles, as plain files the page fetches from this same site.
  const tiles = join(root, 'map', 'tiles');
  mkdirSync(join(outDir, 'map'), { recursive: true });
  for (const f of readdirSync(tiles)) copyFileSync(join(tiles, f), join(outDir, 'map', f));
  // The destination search: every street name with its tiles, and every named place, made from the tiles themselves.
  const tileKeys = JSON.parse(readFileSync(join(tiles, 'index.json'), 'utf8')).tiles;
  writeFileSync(join(outDir, 'map', 'search.json'), JSON.stringify(makeSearchIndex(tileKeys.map((k) => JSON.parse(readFileSync(join(tiles, `${k}.json`), 'utf8'))))));
  copyFileSync(join(root, 'map', 'MAP-DATA.txt'), join(outDir, 'MAP-DATA.txt'));
  copyFolder(join(root, 'check'), join(outDir, 'check'), ['20-find-the-gaps.js', '22-find-the-opening-gaps.js', '24-find-the-scene-gaps.js', '26-find-the-word-gaps.js']);
  const html = readFileSync(join(root, 'ui', 'index.html'), 'utf8').replace(/(src|href)="\.\//g, '$1="./ui/').replace('{{GAME_NAME}}', GAME_NAME.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  writeFileSync(join(outDir, 'index.html'), html);
  // The open page asks for this every minute and reloads itself, between legs, when it changes.
  let sha = 'unknown';
  try { sha = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* no git: the build time alone tells builds apart */ }
  const builtAt = new Date().toISOString();
  writeFileSync(join(outDir, 'version.json'), JSON.stringify({ id: `${sha}-${builtAt}`, sha, builtAt, dev: DEV_SITE, ...(process.env.LIVE === '1' ? { dev: true, live: true } : {}) }));
  writeFileSync(join(outDir, 'story.json'), JSON.stringify(story));
  // Always ask the server whether the page, scripts and story changed, so a reload after a deploy gets the new game.
  writeFileSync(join(outDir, '_headers'), '/*\n  Cache-Control: no-cache\n');
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE.txt'));
  copyFileSync(join(root, 'ATTRIBUTION.md'), join(outDir, 'ATTRIBUTION.txt'));
  return { out: outDir, gaps: r.gaps.length, stories: r.storyCount, beats: r.beatCount };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = bundle();
  console.log(`Built ${r.out}. ${r.stories} arcs, ${r.beats} storylets.`);
}
