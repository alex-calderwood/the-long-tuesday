import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { KINDS, COVER_MS, REVEAL_MS, kindFor, overlayHtml, movesBetween, storyMoves, moveBetween } from './55-move-between-screens.js';

const css = readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), '10-look-brutal.css'), 'utf8');

test('four ways of moving between screens: a wipe, growing and shrinking boxes, blinds, a slide', () => {
  assert.deepEqual(KINDS, ['wipe', 'boxes', 'blinds', 'slide']);
});

test('the way changes from one arrival to the next, and every way comes round', () => {
  const seen = [0, 1, 2, 3, 4, 5, 6, 7].map(kindFor);
  assert.deepEqual(seen, [...KINDS, ...KINDS]);
  assert.equal(kindFor(-1), 'slide');
});

test('long enough to see and under a second all told, with the same times in the style sheet', () => {
  assert.ok(COVER_MS + REVEAL_MS < 1000 && COVER_MS >= 350 && REVEAL_MS >= 350);
  assert.match(css, new RegExp(`--cover: ${COVER_MS}ms; --reveal: ${REVEAL_MS}ms`));
});

test('the pictures carry no words: no text anywhere in what is drawn over the screen', () => {
  for (const k of KINDS) {
    const html = overlayHtml(k);
    assert.equal(html.replace(/<[^>]+>/g, '').trim(), '', k);
    assert.doesNotMatch(html, /alt=|title=|aria-label/, k);
  }
  assert.equal(overlayHtml('slide'), '');
});

test('every change of screen moves, setup and the menu too; the same screen drawn again does not', () => {
  for (const [a, b] of [['landing', 'home'], ['home', 'runSetup'], ['runSetup', 'choose'], ['choose', 'menu'], ['menu', 'choose'], ['choose', 'found']]) assert.ok(movesBetween(a, b), `${a} to ${b}`);
  assert.ok(!movesBetween('found', 'found'));
});

test('the four ways take turns only where a goal is reached or the story moves on', () => {
  for (const [a, b] of [['choose', 'found'], ['effort', 'found'], ['found', 'choose'], ['found', 'effort'], ['found', 'ended'], ['choose', 'ended'], ['choose', 'sighting'], ['sighting', 'choose'], ['sighting', 'found']]) assert.ok(storyMoves(a, b), `${a} to ${b}`);
  for (const [a, b] of [['home', 'runSetup'], ['runSetup', 'choose'], ['choose', 'menu'], ['menu', 'choose'], ['found', 'found']]) assert.ok(!storyMoves(a, b), `${a} to ${b}`);
});

const spyDom = () => {
  const log = [];
  return { log, dom: { show: (k) => log.push(`show ${k}`), phase: (p) => log.push(`phase ${p}`), hide: () => log.push('hide') }, render: () => log.push('render'), wait: async (ms) => log.push(`wait ${ms}`) };
};

test('covered, then the new screen is drawn, then uncovered', async () => {
  const s = spyDom();
  await moveBetween({ dom: s.dom, render: s.render, kind: 'boxes', reduced: false, wait: s.wait, painted: async () => s.log.push('painted') });
  assert.deepEqual(s.log, ['show boxes', 'phase cover', `wait ${COVER_MS}`, 'render', 'painted', 'phase reveal', `wait ${REVEAL_MS}`, 'hide']);
});

test('with reduced motion asked for, the screen is simply drawn: nothing shown, nothing waited for', async () => {
  const s = spyDom();
  await moveBetween({ dom: s.dom, render: s.render, kind: 'wipe', reduced: true, wait: s.wait });
  assert.deepEqual(s.log, ['render']);
});

test('the new screen is drawn even if the animation fails, and the cover always comes off', async () => {
  const s = spyDom();
  const wait = async () => { throw new Error('timer gone'); };
  await moveBetween({ dom: s.dom, render: s.render, kind: 'blinds', reduced: false, wait }).catch(() => {});
  assert.ok(s.log.includes('render'));
  assert.equal(s.log.at(-1), 'hide');
});

test('the style sheet moves with transform only, in the two tones, and switches off for reduced motion', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(block, /\.mv/);
  for (const k of KINDS) assert.match(css, new RegExp(`mv-${k}`), k);
  assert.match(css, /@keyframes/);
  // The walking map's fade toward the horizon is a mask (50-draw-the-screens.test.js), and the one gradient.
  assert.doesNotMatch(css.replace(/(-webkit-)?mask-image: linear-gradient\([^;]*\);/g, ''), /opacity|gradient|box-shadow/);
});
