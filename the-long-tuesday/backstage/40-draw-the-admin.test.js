import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RiTa } from '../language/rita.js';
import { useRita } from '../engine/44-choose-the-words.js';
import { readFileSync } from 'node:fs';
import { chooseSave, viewGame, filterStorylets } from './30-read-the-game.js';
import { TAG_COLORS } from '../ui/48-draw-the-parts.js';
import { gameHtml, hungerHtml, colorsOf, arcsHtml, storyletHtml, howHtml, kindsHtml, READING } from './40-draw-the-admin.js';
import { howItWorks } from './35-say-how-it-works.js';
import { fileURLToPath } from 'node:url';
import { readStory } from '../check/10-read-the-writing.js';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';

useRita(RiTa);
const story = tinyHub();
const view = viewGame(chooseSave(null, null), story, 0);
const listed = (list, opts) => arcsHtml(view, list, opts);
const words = (html) => html.replace(/<[^>]+>/g, ' ');

test('it says which game it is reading and what is in progress', () => {
  assert.match(words(gameHtml(view)), /No game is saved in this browser/);
  assert.match(words(gameHtml({ ...view, which: 'test', phase: 'choose', round: 3 })), /Simulated walk/);
  assert.match(words(gameHtml({ ...view, which: 'real', phase: 'found', round: 2, arcs: [{ ...view.arcs[0], state: 'in progress', done: 1, of: 3 }] })), /Your walk[\s\S]*Arcs in progress[\s\S]*The hub/);
});
test('arcs carry their state in words, their tone and their three notes', () => {
  const t = words(listed(view.storylets));
  for (const x of ['The hub', 'open', 'not open', 'plain', 'Why.', 'Feel.', 'Goal.', 'The left spoke']) assert.ok(t.includes(x), x);
});
test('a storylet opens to its promise, glimpse, scene, conditions, inspiration and file on GitHub, with state and trigger in words', () => {
  const html = listed(view.storylets, { open: new Set(['hub/1']) });
  assert.match(html, /<details [^>]*data-key="hub\/1" open>/);
  for (const x of ['Promise hub 1', 'Glimpse hub 1', 'Scene hub 1', 'A book', 'A writer', 'The door in chapter one.', 'available', 'trigger', 'condition', 'not met']) assert.ok(words(html).includes(x), x);
  const held = { ...view.storylets[0], conditions: [{ text: 'played hub/1', says: 'hub/1 has been played', holds: true, trigger: false }] };
  assert.match(words(listed([held], {})), /condition, met: hub\/1 has been played/);
  assert.match(html, /href="https:\/\/example\.org\/book"/);
  assert.match(html, /href="https:\/\/github\.com\/alex-calderwood\/the-long-tuesday\/blob\/main\/the-long-tuesday\/story\/30-follow-the-stories\/hub\/1\.md"/);
  for (const x of ['When the player runs past', 'On arrival']) assert.ok(words(html).includes(x), x);
  assert.match(listed([], {}), /No storylet/);
});
test('an arc says once what its storylets share: description, hook, how it begins, inspiration, tags; a storylet says only an inspiration of its own', () => {
  const st = tinyHub();
  Object.assign(st.stories[0], { description: 'A bus and a door.', hook: 'A door on a bus', begins: 'anywhere', from: { inspiration: 'A book', by: 'A writer', readMore: ['https://example.org/1', 'https://example.org/2'] } });
  Object.assign(st.stories[0].beats[1], { inspiration: 'Another book', by: 'Somebody', readMore: 'https://example.org/other' });
  const v = viewGame(chooseSave(null, null), st, 0), hub = v.storylets.filter((x) => x.arc === 'hub');
  const html = arcsHtml(v, hub), t = words(html);
  for (const x of ['A bus and a door.', 'A door on a bus', 'It begins anywhere, when the player is hungry.', 'page 1', 'page 2']) assert.ok(t.includes(x), x);
  assert.ok(t.indexOf('A bus and a door.') < t.indexOf('Promise hub 1'), 'the description comes before the storylets');
  assert.equal(html.split('>Inspiration<').length - 1, 2, 'the arc, and the one storylet from another work');
  assert.doesNotMatch(html, /The left spoke<\/h3>/, 'an arc with nothing in the list is left out');
  assert.match(words(arcsHtml(v, v.storylets)), /begins near a place of the kind corner/);
});
test('hunger is a bar with a mark where the player is half hungry, a word, and what is in each spot', () => {
  const h = { level: 0.67, minutes: 2.1, empty: 2, of: 3, spots: [{ key: 'hub/1', promise: 'A <door>', name: 'Hub stop', kind: 'transit' }] };
  const html = hungerHtml(h);
  assert.match(html, /data-hunger="6">Half hungry, 6\d%/);
  assert.match(html, /class="hunger-bar" role="img" aria-label="Hunger 67%: Half hungry" style="--level:67%;--half:50%"/);
  assert.match(words(html), /Half hungry\s+after 1:00[\s\S]*Hungry\s+after 2:00/, 'two empty spots: three times as fast');
  assert.match(hungerHtml({ ...h, level: 3 }), /Hungry, 100%<[\s\S]*--level:100%/, 'never past the end of the bar');
  assert.match(words(html), /2 minutes since the player saw something new, 2 of 3 spots empty/);
  assert.match(html, /A &lt;door&gt;/);
  assert.equal(html.split('Empty').length - 1, 2);
  assert.equal(hungerHtml(null), '');
});
test('writing and saved names are escaped', () => {
  const x = { ...view.storylets[0], scene: '<img src=x onerror=1>', ownInspiration: true, readMore: 'javascript:alert(1)' };
  const html = listed([x], {});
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
  assert.match(page, /href="\.\.\/\?continue=1">Back to the game</);
  const css = readFileSync(new URL('./15-look-plain.css', import.meta.url), 'utf8') + readFileSync(new URL('../ui/08-share-the-look.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /rgba\(|box-shadow|gradient|line-through|opacity/i);
  // Every tone words are set in reads clearly on both backgrounds: 4.5 to 1 or better.
  const color = (name) => { const [, hex, other] = css.match(new RegExp(`--${name}: (?:#([0-9a-f]{6})|var\\(--(\\w+)\\))`)); return hex || color(other); };
  const tone = (name) => { const hex = color(name); const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => (Math.max(tone(a), tone(b)) + 0.05) / (Math.min(tone(a), tone(b)) + 0.05);
  for (const [a, b] of [['ink', 'paper'], ['ink', 'page'], ['quiet', 'paper'], ['quiet', 'page'], ['ink', 'now']]) assert.ok(contrast(a, b) >= 4.5, `${a} on ${b}`);
  for (const f of ['30-read-the-game.js', '35-say-how-it-works.js', '40-draw-the-admin.js', '50-draw-the-map.js', '60-start-the-admin.js']) {
    assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /setItem|removeItem|sendBeacon|XMLHttpRequest|method:\s*'POST'/, f);
  }
});

test('the real writing is shown as the player gets it, without the marks of who speaks', () => {
  const real = viewGame(chooseSave(null, null), readStory(fileURLToPath(new URL('../story', import.meta.url))), 0);
  const t = words(arcsHtml(real, real.storylets));
  assert.match(t, /Do you have last Thursday/);
  assert.doesNotMatch(t, /\[[^\]\n]+\]\s*(&quot;|\u201C)/);
});

test('for a storylet already played, what it waited on was met, and each added paragraph says whether it was added', () => {
  const past = { ...view.storylets[0], state: 'played', conditions: [{ text: 'lives_at: food', says: 'the player goes to food', holds: false, trigger: true }], ifs: [{ text: 'fail', says: 'slowly', holds: false, trigger: true, added: true, words: 'W.' }, { text: 'slip', says: 'less', holds: true, trigger: true, added: false, words: 'V.' }] };
  const out = words(listed([past], {}));
  assert.match(out, /trigger, met when it played: the player goes to food/);
  assert.match(out, /trigger, added when it played: slowly/);
  assert.match(out, /trigger, not added when it played: less/);
  assert.match(words(listed([{ ...past, state: 'waiting', ifs: [] }], {})), /trigger, not met: the player goes to food/);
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
  assert.ok(arcsHtml(v, v.storylets, { colors }).split(slop).length === 2, 'the arc has it, its storylets do not say it again');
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
