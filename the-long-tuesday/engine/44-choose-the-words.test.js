import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RiTa } from '../language/rita.js';
import { useRita, readWords, pickWords, fillIn, sayNow, usesIn, wasTold, speedNow, FOLLOWS } from './44-choose-the-words.js';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import * as P from './32-keep-the-places.js';
import { fillTheMenu } from './70-fill-the-menu.js';

useRita(RiTa);
const words = readWords(`Words for everybody.

movement := [standing | walking | jogging | running] follows pace
color := [red | green | blue | yellow | purple]
fruit := [apple | orange]
`);
const story = { words };
const at = (startedAt, path = []) => ({ mode: 'run', startedAt, walk: { events: [], path, still: null } });
const going = (speed) => at(0, [{ lat: 40, lon: -74, t: 0 }, { lat: 40 + 30 / 111195, lon: -74, t: (30 / speed) * 1000 }]);

test('the library is one line to a set, and the rest of the file is for the reader', () => {
  assert.deepEqual(words.map((w) => [w.name, w.words.length, w.follows]), [['movement', 4, 'pace'], ['color', 5, ''], ['fruit', 2, '']]);
});
test('a set keeps its word for a whole arc in one walk, and other arcs and walks can have another', () => {
  const pick = (startedAt, arc) => pickWords(at(startedAt), story, arc, ['$color'], 0).color;
  for (let i = 0; i < 20; i++) assert.equal(pick(i, 'a'), pick(i, 'a'));
  const walks = new Set(Array.from({ length: 60 }, (_, i) => pick(i * 7919, 'a')));
  assert.equal(walks.size, 5, 'every word comes up');
  assert.ok(Array.from({ length: 20 }, (_, i) => pick(i, 'a') !== pick(i, 'b')).some(Boolean));
});
test('movement says how fast the player is going now', () => {
  const said = (s, now) => sayNow(s, story, 'a', 'You are $movement.', now);
  assert.deepEqual([1.3, 2.4, 3.4].map((v) => said(going(v), 30000)), ['You are walking.', 'You are jogging.', 'You are running.']);
  assert.equal(said(going(3), 90000), 'You are standing.', 'no new point of the path for a while');
  assert.equal(speedNow({ ...going(3), mode: 'workout' }, 0), 0);
});
test('the hour has four words, and the small hours are night', () => {
  const h = (hour) => FOLLOWS.hour.now(null, new Date(2026, 11, 25, hour).getTime());
  assert.deepEqual([3, 5, 11, 12, 17, 21, 23].map(h), [3, 0, 0, 1, 2, 3, 3]);
});
test('RiTa makes the forms, and nothing else in the writing is touched', () => {
  assert.equal(fillIn('$fruit.art().cap() for $2 [sic] | $fruit.pluralize()', { fruit: 'apple' }), 'An apple for $2 [sic] | apples');
  assert.deepEqual(usesIn('It costs $5 and $color.cap()'), [{ name: 'color', forms: ['cap'] }]);
  assert.ok(wasTold('He has a red hat (so far).', 'He has a $color hat (so far).') && !wasTold('He has a hat.', 'He has a $color hat.'));
});
test('what was told is kept with its words: the scene, the script and the recap agree', () => {
  const st = tinyHub(); st.words = words;
  const b = st.stories[0].beats[0];
  Object.assign(b, { glimpse: 'A $color hat.', scene: 'You see a $color hat.\n\n"I like $color," she says.', recap: 'Somebody liked $color.', talk: [{ in: '"I like $color," she says.', by: 'ann', words: 'I like $color.' }] });
  let s = S.begin(S.startSession(st, { mode: 'run', now: 5 }), st);
  const place = { thing: b.key, kind: 'transit', name: 'Stop', lat: 1, lon: 1 };
  const g = P.glimpseAt(s, st, place, 10); s = g.session;
  const color = g.text.match(/A (\w+) hat/)[1];
  assert.ok(words[1].words.includes(color));
  s = S.finishEffort(S.chooseLead(S.setOffer(s, st, [b.key]), b.key, 'place'), st, 'success', { place: 'transit', now: 20 });
  assert.equal(s.last.text, `You see a ${color} hat.\n\n"I like ${color}," she says.`);
  const menu = fillTheMenu(s, st);
  assert.equal(menu.happened[0].text, `Somebody liked ${color}.`);
  assert.deepEqual(menu.script.at(-1).lines.at(-1).parts, [{ say: `I like ${color}.` }, { aside: 'she says' }]);
});
