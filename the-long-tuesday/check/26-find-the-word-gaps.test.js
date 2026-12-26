import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smallStory } from './20-a-small-story.fixture.js';
import { findTheGaps } from './20-find-the-gaps.js';

const gaps = (change) => { const s = smallStory(); s.words = [{ name: 'color', words: ['red', 'blue'], follows: '' }]; change(s); return findTheGaps(s).gaps.map((g) => g.what).filter((w) => /word set|\$/.test(w)); };

test('a $word that is in the library is fine; one that is not, or stands where it cannot be filled in, is a gap', () => {
  assert.deepEqual(gaps((s) => { s.stories[0].beats[0].glimpse = 'A $color hat, $color.art() one.'; }), []);
  assert.match(gaps((s) => { s.stories[0].beats[0].glimpse = 'A $colour hat.'; })[0], /"\$colour" is not a word set/);
  assert.match(gaps((s) => { s.stories[0].beats[0].glimpse = 'A $color.shout() hat.'; })[0], /is not a form/);
  assert.match(gaps((s) => { s.people[0].seenAs = 'a man in a $color hat'; })[0], /cannot stand here/);
});
test('a word set has a plain name, two words or more, and as many as what it follows', () => {
  const one = (w) => gaps((s) => { s.words = [w]; }).join(' ');
  assert.match(one({ name: 'Color', words: ['red', 'blue'], follows: '' }), /a name is small letters/);
  assert.match(one({ name: 'color', words: ['red'], follows: '' }), /two words or more/);
  assert.match(one({ name: 'color', words: ['red', 'blue'], follows: 'pace' }), /exactly 4 words/);
  assert.match(one({ name: 'color', words: ['red', 'blue'], follows: 'mood' }), /is not one of: pace, hour/);
});
