// Builds dist/: the page, its scripts and the story, ready to serve as plain files.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execSync } from 'node:child_process';
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { readStory } from '../20-check-the-story/10-read-the-writing.js';
import { findTheGaps } from '../20-check-the-story/20-find-the-gaps.js';
import { GAME_NAME } from '../40-show-the-game/05-name-the-game.js';
import { makeSearchIndex } from '../37-get-there-on-time/10-find-the-destination.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isCode = (f) => /\.(js|css)$/.test(f) && !/\.test\.js$/.test(f) && !/fixture/.test(f);

function copyFolder(from, to, only) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from)) if (isCode(f) && (!only || only.includes(f))) copyFileSync(join(from, f), join(to, f));
}

export function bundle(outDir = join(root, 'dist'), { story = readStory(join(root, '10-write-the-story')) } = {}) {
  const r = findTheGaps(story);
  if (r.gaps.length) throw new Error(`the story has ${r.gaps.length} gap(s), so it was not built:\n${r.gaps.map((g) => '  ' + g.what).join('\n')}`);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyFolder(join(root, '40-show-the-game'), join(outDir, '40-show-the-game'));
  copyFolder(join(root, '30-tell-the-story'), join(outDir, '30-tell-the-story'));
  copyFolder(join(root, '35-find-your-way'), join(outDir, '35-find-your-way'));
  copyFolder(join(root, '37-get-there-on-time'), join(outDir, '37-get-there-on-time'));
  // The test walk: its code, and its page at /admin/.
  copyFolder(join(root, '45-look-behind-the-game'), join(outDir, '45-look-behind-the-game'));
  mkdirSync(join(outDir, 'admin'), { recursive: true });
  writeFileSync(join(outDir, 'admin', 'index.html'), readFileSync(join(root, '45-look-behind-the-game', 'index.html'), 'utf8'));
  // The map tiles, as plain files the page fetches from this same site.
  const tiles = join(root, '60-map-the-city', 'tiles');
  mkdirSync(join(outDir, 'map'), { recursive: true });
  for (const f of readdirSync(tiles)) copyFileSync(join(tiles, f), join(outDir, 'map', f));
  // The destination search: every street name with its tiles, and every named place, made from the tiles themselves.
  const tileKeys = JSON.parse(readFileSync(join(tiles, 'index.json'), 'utf8')).tiles;
  writeFileSync(join(outDir, 'map', 'search.json'), JSON.stringify(makeSearchIndex(tileKeys.map((k) => JSON.parse(readFileSync(join(tiles, `${k}.json`), 'utf8'))))));
  copyFileSync(join(root, '60-map-the-city', 'MAP-DATA.txt'), join(outDir, 'MAP-DATA.txt'));
  copyFolder(join(root, '20-check-the-story'), join(outDir, '20-check-the-story'), ['20-find-the-gaps.js', '22-find-the-fragment-gaps.js', '24-find-the-scene-gaps.js']);
  const html = readFileSync(join(root, '40-show-the-game', 'index.html'), 'utf8').replace(/(src|href)="\.\//g, '$1="./40-show-the-game/').replace('{{GAME_NAME}}', GAME_NAME.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  writeFileSync(join(outDir, 'index.html'), html);
  // The open page asks for this every minute and reloads itself, between legs, when it changes.
  let sha = 'unknown';
  try { sha = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* no git: the build time alone tells builds apart */ }
  const builtAt = new Date().toISOString();
  writeFileSync(join(outDir, 'version.json'), JSON.stringify({ id: `${sha}-${builtAt}`, sha, builtAt }));
  writeFileSync(join(outDir, 'story.json'), JSON.stringify(story));
  // Always ask the server whether the page, scripts and story changed, so a reload after a deploy gets the new game.
  writeFileSync(join(outDir, '_headers'), '/*\n  Cache-Control: no-cache\n');
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE.txt'));
  copyFileSync(join(root, 'ATTRIBUTION.md'), join(outDir, 'ATTRIBUTION.txt'));
  return { out: outDir, gaps: r.gaps.length, passages: `${r.passageDone} of ${r.passageTotal}`, stories: r.storyCount, beats: r.beatCount };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = bundle();
  console.log(`Built ${r.out}. ${r.stories} stories, ${r.beats} beats, ${r.passages} passages.`);
}
