import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { findTheGaps, PLACE_KINDS } from './20-find-the-gaps.js';
import { smallStory } from './20-a-small-story.fixture.js';
import { readStory } from './10-read-the-writing.js';
import { startSession, begin, available, chooseLead, finishEffort, nextRound, setOffer, finishStory } from '../engine/30-play-the-session.js';
import { useRita } from '../engine/44-choose-the-words.js';
import { RiTa } from '../language/rita.js';
import { openingsFor } from '../engine/76-pick-the-opening.js';

const gaps = (change) => { const s = smallStory(); change(s.openings, s); return findTheGaps(s).gaps.map((g) => g.what).join('\n'); };

test('every walk has an opening that fits: any destination, and none', () => {
  assert.equal(gaps(() => {}), '');
  assert.match(gaps((o) => { o[0].goesTo = ['food']; }), /fit every destination/);
  assert.match(gaps((o) => { o[0].nowhere = ''; }), /with no destination/);
  assert.match(gaps((o) => { o[0].nowhere = 'To $destination.'; }), /cannot say \$destination/);
  assert.equal(gaps((o) => { o[0].opening = 'To $destination.'; }), '');
});
test('an opening names real kinds and arcs, and says what it is drawn from', () => {
  assert.match(gaps((o) => { o[0].goesTo = ['any', 'moon']; }), /moon.*not a kind of place/);
  assert.match(gaps((o) => { o[0].opens = ['nope']; }), /nope.*not an arc/);
  assert.match(gaps((o) => { o[0].by = ''; }), /no "by"/);
  assert.match(gaps((o, s) => { s.endings[0].opening = ['nope']; }), /nope.*not an opening/);
});

test('an opening with an arc says what the player sets out to do, and has something to say however the walk ends', () => {
  const all = gaps((o, s) => { o[0].opens = [s.stories[0].id]; });
  for (const re of [/no "goal"/, /no "## unfinished"/, /no ending is told when its arc is finished/]) assert.match(all, re);
  assert.equal(gaps((o, s) => { Object.assign(o[0], { opens: [s.stories[0].id], goal: 'Find it', unfinished: 'You did not.' }); Object.assign(s.endings[0], { opening: ['start'], closed: [s.stories[0].id] }); }), '');
});

const story = readStory(fileURLToPath(new URL('../story', import.meta.url)));
test('in the game, every kind of place has an opening of its own, and every opening leads to an arc with an ending', () => {
  for (const kind of PLACE_KINDS) assert.ok(story.openings.some((o) => o.goesTo.includes(kind)), kind);
  assert.ok(openingsFor(story, null).length >= 3);
  for (const o of story.openings) {
    assert.ok(o.opens.length, o.id);
    const end = story.endings.find((e) => e.opening.includes(o.id));
    assert.ok(end && o.opens.includes(end.closed[0]), `${o.id} has an ending told when its arc is finished`);
    assert.deepEqual(o.tags, ['postmodern-openers']);
  }
});
test('the arcs of the openings share people', () => {
  const arcs = story.stories.filter((s) => s.tags.includes('postmodern-openers'));
  const seen = {};
  for (const a of arcs) for (const p of new Set(a.beats.flatMap((b) => b.with))) (seen[p] ||= []).push(a.id);
  assert.ok(Object.values(seen).filter((in_) => in_.length >= 2).length >= 5, JSON.stringify(seen));
});
test('played through, every opening ends in its own ending', () => {
  useRita(RiTa);
  for (const o of story.openings) {
    let s = begin({ ...startSession(story, { mode: 'run', dest: { name: 'Elm Park' }, now: 1000 }), opener: o.id }, story);
    assert.ok(finishStory(s, story).ending.before.startsWith('You did not') || o.id === 'ticket', `${o.id}, ended at once`);
    for (let n = 1; n <= 3; n++) {
      const key = `${o.opens[0]}/${n}`;
      assert.ok(available(s, story).includes(key), `${key} is next`);
      s = finishEffort(chooseLead(setOffer(s, story, [key]), key, 'place'), story, 'success', { place: 'food' });
      if (n === 2 && o.id !== 'line') assert.ok(available(s, story).includes('theline/1'), `${o.id} leads into the line`);
      if (n < 3) s = nextRound(s, story);
    }
    const end = finishStory(s, story).ending;
    assert.deepEqual(end.opening, [o.id]); assert.equal(end.before, undefined); assert.doesNotMatch(end.text, /\$[a-z]/);
  }
});
