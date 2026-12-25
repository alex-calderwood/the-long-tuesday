import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSave, viewGame } from './30-read-the-game.js';
import { gameHtml, arcsHtml, storyletHtml, storyletsHtml, howHtml, kindsHtml, READING } from './40-draw-the-admin.js';
import { howItWorks } from './35-say-how-it-works.js';
import { fileURLToPath } from 'node:url';
import { readStory } from '../20-check-the-story/10-read-the-writing.js';
import { tinyHub } from '../30-tell-the-story/05-a-tiny-hub.fixture.js';

const story = tinyHub();
const view = viewGame(chooseSave(null, null), story, 0);
const words = (html) => html.replace(/<[^>]+>/g, ' ');

test('it says which game it is reading and what is in progress', () => {
  assert.match(words(gameHtml(view)), /No game is saved in this browser/);
  assert.match(words(gameHtml({ ...view, which: 'test', phase: 'choose', round: 3 })), /test walk/);
  assert.match(words(gameHtml({ ...view, which: 'real', phase: 'found', round: 2, arcs: [{ ...view.arcs[0], state: 'in progress', done: 1, of: 3 }] })), /real walk[\s\S]*In progress[\s\S]*The hub/);
});
test('arcs carry their state in words, their tone and their three notes', () => {
  const t = words(arcsHtml(view));
  for (const x of ['The hub', 'open', 'not open', 'plain', 'Why.', 'Feel.', 'Goal.', 'The left spoke']) assert.ok(t.includes(x), x);
});
test('a storylet opens to its promise, glimpse, scene, conditions, source and file on GitHub, with state and trigger in words', () => {
  const html = storyletsHtml(view.storylets, { open: new Set(['hub/1']) });
  assert.match(html, /<details data-key="hub\/1" open>/);
  for (const x of ['Promise hub 1', 'Glimpse hub 1', 'Scene hub 1', 'A book', 'A writer', 'The door in chapter one.', 'could match now', 'trigger', 'condition', 'does not hold']) assert.ok(words(html).includes(x), x);
  const held = { ...view.storylets[0], conditions: [{ text: 'played hub/1', says: 'hub/1 has been told', holds: true, trigger: false }] };
  assert.match(words(storyletsHtml([held], {})), /condition, holds now: hub\/1 has been told/);
  assert.match(html, /href="https:\/\/example\.org\/book"/);
  assert.match(html, /href="https:\/\/github\.com\/alex-calderwood\/the-long-tuesday\/blob\/main\/the-long-tuesday\/10-write-the-story\/30-follow-the-stories\/hub\/1\.md"/);
  assert.match(storyletsHtml([], {}), /No storylet/);
});
test('writing and saved names are escaped', () => {
  const x = { ...view.storylets[0], scene: '<img src=x onerror=1>', readMore: 'javascript:alert(1)' };
  const html = storyletsHtml([x], {});
  assert.doesNotMatch(html, /<img|href="javascript/);
});
test('how it works is drawn, each kind of place lists what it could hold, and there are 8 to 12 links to read', () => {
  assert.match(howHtml(howItWorks(story)), /<table/);
  assert.match(words(kindsHtml(view.storylets)), /transit[\s\S]*hub\/1|hub\/1/);
  assert.ok(READING.length >= 8 && READING.length <= 12);
  for (const r of READING) assert.ok(/^https:\/\//.test(r.url) && r.title && r.good);
});
test('each ending is listed with when it is told and what it is drawn from, linked', () => {
  const html = howHtml(howItWorks(story));
  assert.match(html, /<td>Some<\/td><td>1 or more arcs finished<\/td><td><a href="https:\/\/example\.org\/book"[^>]*>A book<\/a>, A writer\. The door in chapter one\.<\/td>/);
  assert.match(html, /<td>Both<\/td><td>finished: The left spoke, The right spoke<\/td>/);
  assert.match(html, /<td>None<\/td><td>nothing else fits<\/td>/);
  const bad = tinyHub();
  Object.assign(bad.endings[0], { name: '<b>x', readMore: 'javascript:alert(1)' });
  assert.doesNotMatch(howHtml(howItWorks(bad)), /<b>x|href="javascript/);
});
test('the page asks not to be indexed, has the walk at the top, and the look has the game\'s two tones only', () => {
  const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.ok(page.indexOf('Walk it from your chair') < page.indexOf('<section'));
  assert.match(page, /HOW-TO-WRITE\.md/);
  const css = readFileSync(new URL('./15-look-plain.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|box-shadow|gradient|line-through|opacity/i);
  for (const f of ['30-read-the-game.js', '35-say-how-it-works.js', '40-draw-the-admin.js', '50-draw-the-map.js', '60-start-the-admin.js']) {
    assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /setItem|removeItem|sendBeacon|XMLHttpRequest|method:\s*'POST'/, f);
  }
});

test('the real writing is shown as the player gets it, without the marks of who speaks', () => {
  const real = viewGame(chooseSave(null, null), readStory(fileURLToPath(new URL('../10-write-the-story', import.meta.url))), 0);
  const t = words(storyletsHtml(real.storylets, {}));
  assert.match(t, /Do you have last Thursday/);
  assert.doesNotMatch(t, /\[[^\]\n]+\]\s*(&quot;|\u201C)/);
});

test('for a storylet already told, what it waited on is past, and each added paragraph says whether it was added', () => {
  const past = { ...view.storylets[0], state: 'past', conditions: [{ text: 'lives_at: food', says: 'the player goes to food', holds: false, trigger: true }], ifs: [{ text: 'fail', says: 'slowly', holds: false, trigger: true, added: true, words: 'W.' }, { text: 'slip', says: 'less', holds: true, trigger: true, added: false, words: 'V.' }] };
  const out = words(storyletsHtml([past], {}));
  assert.match(out, /trigger, held when it was told: the player goes to food/);
  assert.match(out, /trigger, added when it was told: slowly/);
  assert.match(out, /trigger, not added when it was told: less/);
  assert.match(words(storyletsHtml([{ ...past, state: 'waiting', ifs: [] }], {})), /trigger, not yet: the player goes to food/);
});
test('the copy under the map has no address of its own, so links go to the list', () => {
  assert.doesNotMatch(storyletHtml(view.storylets[0], true, true), / id=/);
  assert.match(storyletHtml(view.storylets[0]), / id="s-/);
});
