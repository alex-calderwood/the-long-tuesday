import { unclearTitle } from './24-find-the-scene-gaps.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findTheGaps } from './20-find-the-gaps.js';
import { tinyHub, scene } from '../engine/05-a-tiny-hub.fixture.js';
import { parseWritingFile, readStory } from './10-read-the-writing.js';

const gapsOf = (s) => findTheGaps(s).gaps.map((g) => g.what);
const has = (s, ...res) => gapsOf(s).some((w) => res.every((re) => re.test(w)));
const changed = (key, more) => { const s = tinyHub(); for (const a of s.stories) for (const b of a.beats) if (b.key === key) Object.assign(b, more); return s; };

test('a title says only what could be seen or heard from the street', () => {
  for (const t of ['A messenger in muddy boots is looking for somebody who left home today', 'An old man with wings is trying to take off', 'A man is too nervous to ring a doorbell', 'A man is secretly following an old man']) assert.match(unclearTitle(t), /nobody could see or hear/, t);
  for (const t of ['A trail of muddy boot prints goes from one person to the next', 'A boy in boots too big for him is carrying a letter in both hands']) assert.equal(unclearTitle(t), null, t);
});
test('a hub and two spokes in the new format have no gaps', () => assert.deepEqual(gapsOf(tinyHub()), []));

test('a storylet needs its inspiration, by, a https read_more and drawn_from', () => {
  for (const [more, re] of [[{ inspiration: '' }, /"inspiration"/], [{ by: '' }, /"by"/], [{ readMore: '' }, /"read_more"/], [{ readMore: 'http://example.org' }, /https/], [{ readMore: 'https://' }, /https/], [{ drawnFrom: ' ' }, /"drawn_from"/]]) assert.ok(has(changed('hub/1', more), /hub\/1/, re), JSON.stringify(more));
});
test('a storylet needs a promise, a glimpse, a scene, a recap and an icon', () => {
  for (const [more, re] of [[{ promise: '' }, /"promise"/], [{ glimpse: '' }, /"glimpse"/], [{ scene: '' }, /"scene"/], [{ recap: '' }, /"recap"/], [{ icon: '' }, /icon/]]) assert.ok(has(changed('hub/1', more), /hub\/1/, re), String(re));
});
test('a glimpse is at most 25 words, a scene 40 to 110, a promise as long as it needs to be', () => {
  const w = (n) => Array(n).fill('word').join(' ');
  assert.ok(has(changed('hub/1', { glimpse: w(26) }), /hub\/1/, /26 words/, /25/));
  assert.deepEqual(gapsOf(changed('hub/1', { glimpse: w(25) })), []);
  assert.ok(has(changed('hub/1', { scene: w(39) }), /39 words/, /40 to 110/) && has(changed('hub/1', { scene: w(111) }), /111 words/));
  for (const n of [40, 110]) assert.deepEqual(gapsOf(changed('hub/1', { scene: w(n) })), []);
  assert.deepEqual(gapsOf(changed('hub/1', { promise: w(20) })), []);
});
test('an arc needs its tone and its three notes, and two storylets', () => {
  const s = tinyHub(); s.stories[1].notes = { why: '', feel: 'x', goals: [] }; s.stories[1].tone = '';
  assert.ok(has(s, /left/, /why it is here/) && has(s, /left/, /goals for the writing/) && has(s, /left/, /tone/) && !has(s, /left/, /should feel/));
  const t = tinyHub(); t.stories[1].beats = [{ ...t.stories[1].beats[0], closes: true }];
  assert.ok(has(t, /left/, /at least 2 storylets/));
});

// ---- names ----
test('a name may be used only where the player must have learned it: here, or in an earlier storylet of the arc', () => {
  assert.ok(has(changed('hub/1', { scene: `${tinyHub().stories[0].beats[0].scene} Ann waves.` }), /hub\/1/, /Ann/, /learned/));
  assert.deepEqual(gapsOf(changed('hub/3', { glimpse: 'Ann is on a bench.', promise: 'Ann is waiting', recap: 'Ann left.' })), []);
});
test('the promise and the glimpse come before the scene that teaches the name', () => {
  for (const part of ['promise', 'glimpse']) assert.ok(has(changed('hub/2', { [part]: 'Ann is here.' }), /hub\/2/, /Ann/, new RegExp(part)), part);
  assert.deepEqual(gapsOf(changed('hub/2', { recap: 'Ann gave you a can.', more: 'Ann waves.' })), []);
});
test('a name learned in the storylet that opened this arc, in "needs: named", or under the condition of an "## if", counts', () => {
  const add = (key, t) => `${tinyHub().stories.flatMap((s) => s.beats).find((b) => b.key === key).scene} ${t}`;
  assert.deepEqual(gapsOf(changed('left/1', { scene: add('left/1', 'Ann waves.') })), [], 'only hub/2 opens left, and it names Ann');
  assert.ok(has(changed('right/1', { scene: add('right/1', 'Bob waves.') }), /right\/1/, /Bob/));
  assert.deepEqual(gapsOf(changed('right/1', { needs: ['named bob'], scene: add('right/1', 'Bob waves.') })), []);
  assert.deepEqual(gapsOf(changed('right/1', { callbacks: [{ when: 'closed left', text: 'Bob waves.' }] })), []);
  assert.ok(has(changed('right/1', { callbacks: [{ when: 'visited water', text: 'Bob waves.' }] }), /right\/1/, /Bob/));
  const two = changed('hub/1', { opens: ['left'] });
  two.stories[1].beats[0].scene += ' Ann waves.';
  assert.deepEqual(gapsOf(two), [], 'it takes the can, and whoever gives the can names her');
  two.stories[1].beats[0].takes = [];
  assert.ok(has(two, /left\/1/, /Ann/), 'opened by two storylets, only one of which names her');
});
test('"names" is somebody who exists, and the scene says the name', () => {
  assert.ok(has(changed('hub/1', { names: ['zed'] }), /hub\/1/, /zed/));
  assert.ok(has(changed('hub/1', { names: ['bob'] }), /hub\/1/, /never says "Bob"/));
});
test('somebody in a new storylet needs a seen_as, unless their name is only a description', () => {
  const s = tinyHub(); s.people[1].seenAs = '';
  assert.ok(has(s, /ann/, /seen_as/));
  const t = tinyHub(); t.people[0].seenAs = '';
  assert.deepEqual(gapsOf(t), []);
});
test('somebody in a storylet has to be in two of them, and may stay in one arc', () => {
  const s = tinyHub(); s.people.push({ id: 'dot', name: 'Dot', seenAs: 'a girl', icon: s.people[0].icon, file: 'p/dot.md' });
  s.stories[2].beats[0].with.push('dot');
  assert.ok(has(s, /dot/, /come back/));
  s.stories[2].beats[1].with.push('dot');
  assert.ok(!has(s, /dot/, /come back/));
});

// ---- arcs and things ----
test('"opens" names an arc; an arc that nothing can open, or that cannot be finished, is refused', () => {
  assert.ok(has(changed('hub/2', { opens: ['left', 'right', 'nope'] }), /hub\/2/, /nope/));
  const s = changed('left/2', { opens: ['right'] }); s.stories[0].beats[1].opens = ['left']; s.stories[1].beats[1].needs = ['closed right'];
  assert.ok(has(s, /arc right/, /nothing can open/));
  assert.ok(has(s, /arc left/, /cannot be finished/));
  const own = changed('hub/2', { opens: ['left', 'right', 'hub'] });
  assert.ok(has(own, /arc hub/, /nothing can open/));
});
test('a thing taken has to be given somewhere else first, and be written in 25-carry-the-things', () => {
  assert.ok(has(changed('hub/2', { gives: [] }), /left\/1/, /takes "can"/, /never given/));
  assert.ok(has(changed('hub/2', { gives: ['can', 'zither'] }), /hub\/2/, /zither/, /25-carry-the-things/));
  const s = tinyHub(); Object.assign(s.things[0], { text: '', icon: '', name: '' });
  for (const re of [/no name/, /no icon/, /no description/]) assert.ok(has(s, /thing can/, re), String(re));
});
test('the new conditions are read, and must name what exists', () => {
  assert.deepEqual(gapsOf(changed('hub/3', { needs: ['named ann', 'carrying can', 'opened left', 'passed food'] })), []);
  for (const c of ['named zed', 'carrying zither', 'opened nope', 'passed moon', 'fail']) assert.ok(has(changed('hub/3', { needs: [c] }), /hub\/3/, new RegExp(c.split(' ').at(-1))), c);
});
test('no dashes in a scene, a glimpse, "more" or an "## if"', () => {
  for (const more of [{ glimpse: 'A \u2014 b.' }, { more: 'A \u2013 b.' }, { callbacks: [{ when: 'fail', text: 'A \u2014 b.' }] }]) assert.ok(has(changed('hub/1', more), /hub\/1/, /dash/), JSON.stringify(more));
});

// ---- goals ----
test('a timed goal with its own sentences is fine; what a goal needs is checked', () => {
  const goals = Array.from({ length: 12 }, (_, i) => ({ id: `g${i}`, kind: 'green', short: 's', line: 'l', leg: 'timed', reached: 'R.', missed: 'M.', late: 'L.', needs: [], file: `g${i}.md` }));
  assert.deepEqual(gapsOf({ ...tinyHub(), goals }), []);
  goals[3].needs = ['carrying zither']; goals[4].late = 'A \u2014 b.';
  assert.ok(has({ ...tinyHub(), goals }, /goal g3/, /zither/) && has({ ...tinyHub(), goals }, /goal g4/, /dash/));
});

// ---- the page writers read ----
test('the example in HOW-TO-WRITE.md is a whole storylet that would pass', () => {
  const doc = readFileSync(new URL('../story/HOW-TO-WRITE.md', import.meta.url), 'utf8');
  const block = [...doc.matchAll(/```\n(---\n[\s\S]*?)\n```/g)].map((m) => m[1]).find((x) => /## scene/.test(x));
  assert.ok(block, 'there is one');
  const { meta, sections } = parseWritingFile(block);
  const words = (t) => t.split(/\s+/).filter(Boolean).length;
  for (const k of ['drawn_from', 'lives_at']) assert.ok(meta[k] && meta[k].length, k);
  const arc = parseWritingFile([...doc.matchAll(/```\n(---\n[\s\S]*?)\n```/g)].map((m) => m[1]).find((x) => /## why it is here/.test(x)));
  for (const k of ['id', 'name', 'tone', 'inspiration', 'by', 'begins']) assert.ok(arc.meta[k], k);
  assert.match(arc.meta.read_more, /^https:\/\//);
  assert.ok(arc.sections.description && arc.sections.hook);
  assert.ok(words(sections.glimpse) <= 25 && words(sections.scene) >= 40 && words(sections.scene) <= 110 && sections.recap && sections.promise);
  assert.doesNotMatch(doc, /## (success|slip|lead)\b/, 'only the new format is taught');
});
test('HOW-TO-WRITE.md lists every shape of a walk', async () => {
  const { PATTERNS } = await import('../engine/06-sift-the-log.js');
  const doc = readFileSync(new URL('../story/HOW-TO-WRITE.md', import.meta.url), 'utf8');
  for (const p of PATTERNS) if (!p.name.includes('<')) assert.ok(doc.includes(`\`${p.name}\``), p.name);
});

test('every quotation says who speaks, somebody real or in plain words, and the mark stands right before it', () => {
  const said = (glimpse) => { const st = tinyHub(); st.stories[0].beats[0] = scene('hub', 1, { with: ['ann', 'cat'], livesAt: ['transit'], glimpse }); return findTheGaps(st).gaps.map((g) => g.what).filter((x) => /speak|mark/.test(x)); };
  assert.deepEqual(said('[ann] "Taxi!" she shouts.'), []);
  assert.deepEqual(said('[a man on a bike] "Taxi!" he shouts.'), []);
  assert.match(said('"Taxi!" she shouts.').join(), /nobody is marked as speaking/);
  assert.match(said('[anne] "Taxi!" she shouts.').join(), /"anne" is nobody/);
  assert.match(said('[ann] She shouts "Taxi!" at a bus.').join(), /right before/);
});

test('no speaker mark is left in anything the real story shows or says', () => {
  const real = readStory(fileURLToPath(new URL('../story', import.meta.url)));
  const beats = real.stories.flatMap((s) => s.beats);
  assert.ok(beats.some((b) => b.talk.length));
  for (const b of beats) for (const t of [b.promise, b.glimpse, b.scene, b.more, b.recap, ...b.callbacks.map((c) => c.text)]) assert.doesNotMatch(t, /\[/, b.key);
});

test('a title that points at something the player has not met is pointed out; a plain one is not', () => {
  for (const t of ['A goose is in line for the bus', 'It is raining meat outside a café', 'A man is taking directions from a pigeon']) assert.equal(unclearTitle(t), null, t);
  for (const t of ['There is a paw under that door', 'That green door is here too','He is taking directions from a pigeon', 'They are measuring how far up it is', 'The cat has been delivered', 'A green door is here again']) assert.ok(unclearTitle(t), t);
});
test('no title in the story takes for granted what the player has not seen, and none is used twice', () => {
  const all = readStory(fileURLToPath(new URL('../story', import.meta.url))).stories.flatMap((s) => s.beats);
  assert.deepEqual(all.filter((b) => unclearTitle(b.promise)).map((b) => b.promise), []);
  assert.equal(new Set(all.map((b) => b.promise)).size, all.length);
});
