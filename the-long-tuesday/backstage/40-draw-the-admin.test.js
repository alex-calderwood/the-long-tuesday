import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSave, viewGame, filterStorylets } from './30-read-the-game.js';
import { TAG_COLORS } from '../ui/48-draw-the-parts.js';
import { gameHtml, colorsOf, arcsHtml, storyletHtml, storyletsHtml, howHtml, kindsHtml, READING } from './40-draw-the-admin.js';
import { howItWorks } from './35-say-how-it-works.js';
import { fileURLToPath } from 'node:url';
import { readStory } from '../check/10-read-the-writing.js';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';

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
  assert.match(html, /<details [^>]*data-key="hub\/1" open>/);
  for (const x of ['Promise hub 1', 'Glimpse hub 1', 'Scene hub 1', 'A book', 'A writer', 'The door in chapter one.', 'could match now', 'trigger', 'condition', 'does not hold']) assert.ok(words(html).includes(x), x);
  const held = { ...view.storylets[0], conditions: [{ text: 'played hub/1', says: 'hub/1 has been told', holds: true, trigger: false }] };
  assert.match(words(storyletsHtml([held], {})), /condition, holds now: hub\/1 has been told/);
  assert.match(html, /href="https:\/\/example\.org\/book"/);
  assert.match(html, /href="https:\/\/github\.com\/alex-calderwood\/the-long-tuesday\/blob\/main\/the-long-tuesday\/story\/30-follow-the-stories\/hub\/1\.md"/);
  for (const x of ['Shown next to the arrow', 'Told when you run past', 'Told when you arrive']) assert.ok(words(html).includes(x), x);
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
test('the page asks not to be indexed, has the walk at the top, and nothing in the look is faint', () => {
  const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.ok(page.indexOf('Play with a simulated location') < page.indexOf('<section'));
  assert.match(page, /HOW-TO-WRITE\.md/);
  const css = readFileSync(new URL('./15-look-plain.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /rgba\(|box-shadow|gradient|line-through|opacity/i);
  // Every tone words are set in reads clearly on both backgrounds: 4.5 to 1 or better.
  const tone = (name) => { const [, hex] = css.match(new RegExp(`--${name}: #([0-9a-f]{6})`)); const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => (Math.max(tone(a), tone(b)) + 0.05) / (Math.min(tone(a), tone(b)) + 0.05);
  for (const [a, b] of [['ink', 'paper'], ['ink', 'page'], ['quiet', 'paper'], ['quiet', 'page'], ['ink', 'now']]) assert.ok(contrast(a, b) >= 4.5, `${a} on ${b}`);
  for (const f of ['30-read-the-game.js', '35-say-how-it-works.js', '40-draw-the-admin.js', '50-draw-the-map.js', '60-start-the-admin.js']) {
    assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /setItem|removeItem|sendBeacon|XMLHttpRequest|method:\s*'POST'/, f);
  }
});

test('the real writing is shown as the player gets it, without the marks of who speaks', () => {
  const real = viewGame(chooseSave(null, null), readStory(fileURLToPath(new URL('../story', import.meta.url))), 0);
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

test('tags show on arcs and storylets in one color each, readable, and the list can be cut to one tag', () => {
  const tagged = tinyHub();
  tagged.stories[0].tags = ['slop']; tagged.stories[0].beats[0].tags = ['slop', 'funny'];
  const v = viewGame(chooseSave(null, null), tagged, 0);
  const colors = colorsOf(v), slop = `data-color="${colors.get('slop')}">slop<`;
  assert.ok(arcsHtml(v).includes(slop) && storyletsHtml(v.storylets, { colors }).includes(slop));
  assert.notEqual(colors.get('slop'), colors.get('funny'));
  assert.deepEqual(filterStorylets(v.storylets, { tag: 'funny' }).map((x) => x.key), [tagged.stories[0].beats[0].key]);
  const css = readFileSync(new URL('./15-look-plain.css', import.meta.url), 'utf8');
  for (let i = 0; i < TAG_COLORS; i++) {
    const [, hex] = css.match(new RegExp(`--tag-${i}: #([0-9a-f]{6})`));
    const [r, g, b] = [0, 2, 4].map((k) => (parseInt(hex.slice(k, k + 2), 16) / 255) ** 2.2);
    assert.ok((0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) / 0.053 >= 4.5, `tag color ${i} under black words`);
  }
});
test('tags are read from the writing, and no screen of the game shows them', () => {
  const real = readStory(fileURLToPath(new URL('../story', import.meta.url)));
  assert.ok(real.stories.every((s) => Array.isArray(s.tags) && s.beats.every((b) => Array.isArray(b.tags))));
  for (const f of ['50-draw-the-screens.js', '49-draw-the-places.js', '60-start-the-game.js']) assert.doesNotMatch(readFileSync(new URL(`../ui/${f}`, import.meta.url), 'utf8'), /\.tags\b/, f);
});
