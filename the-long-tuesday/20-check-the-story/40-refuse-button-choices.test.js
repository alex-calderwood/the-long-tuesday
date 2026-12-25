import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findButtonChoices, readPageSources } from './40-refuse-button-choices.js';

test('the real page has no button that makes a story choice', () => {
  const dir = fileURLToPath(new URL('../40-show-the-game', import.meta.url));
  const sources = readPageSources(dir);
  assert.ok(sources.length >= 5, 'it reads the page files');
  assert.deepEqual(findButtonChoices(sources), []);
});

test('a button that picks a story is refused, however it is spelled', () => {
  const bad = [
    { file: 'a.js', text: '`<button class="choice" data-act="pick" data-beat="${key}">x</button>`' },
    { file: 'b.js', text: "html += '<button data-beat=\"one/1\">Go</button>'" },
    { file: 'c.js', text: "pick(el) { session = S.chooseLead(session, el.dataset.beat, 'button'); }" },
    { file: 'd.js', text: "S.chooseLead(session, key)" },
  ];
  const found = findButtonChoices(bad);
  assert.deepEqual([...new Set(found.map((f) => f.file))].sort(), ['a.js', 'b.js', 'c.js', 'd.js']);
  assert.ok(found.every((f) => f.what.length > 10));
});

test('going to a place, turning, or the engine\'s ranking are allowed; comments do not count', () => {
  const fine = [
    { file: 'e.js', text: "S.chooseLead(session, option.thing, 'place'); S.chooseLead(session, k, 'turn'); S.chooseLead(session, key, 'rank');" },
    { file: 'f.js', text: "// there is no data-act=\"pick\" button any more" },
  ];
  assert.deepEqual(findButtonChoices(fine), []);
});

test('the buttons that were taken out cannot come back, and no level word is printed', () => {
  const bad = ['easing', 'newPlaces', 'next', 'finish', 'usePractice'].map((a) => ({ file: `${a}.js`, text: `'<button data-act="${a}">x</button>'` }));
  bad.push({ file: 'level.js', text: '`<p class="meta">${f.level}</p>`' }, { file: 'word.js', text: "'<button data-act=\"report\">fail</button>'" }, { file: 'table.js', text: "const LEVEL_WORD = {};" });
  assert.deepEqual([...new Set(findButtonChoices(bad).map((f) => f.file))].sort(), bad.map((b) => b.file).sort());
});
