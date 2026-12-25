import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync as makeTempDir, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseWritingFile, readStory } from './10-read-the-writing.js';

// Every temp story is removed when the file's tests end.
const made = [];
const mkdtempSync = (prefix) => { const d = makeTempDir(prefix); made.push(d); return d; };
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

test('reads front matter values, inline lists and dash lists', () => {
  const { meta, sections } = parseWritingFile(`---\nid: a\nwith: [cat, ann]\nseconds: 40\nafter:\n  - one/1\n---\n## lead\nWalk.\n\n## lines\n- one\n- two\n`);
  assert.equal(meta.id, 'a');
  assert.deepEqual(meta.with, ['cat', 'ann']);
  assert.equal(meta.seconds, 40);
  assert.deepEqual(meta.after, ['one/1']);
  assert.equal(sections.lead, 'Walk.');
  assert.deepEqual(sections.lines, ['one', 'two']);
});

test('a value may contain a colon, and a byte order mark does not hide the front matter', () => {
  assert.equal(parseWritingFile('\uFEFF---\ndo: 5 reps: slow\n---\n').meta.do, '5 reps: slow');
});

test('a file with no front matter is still read, with no meta', () => {
  const r = parseWritingFile('## ending\nThe end.');
  assert.deepEqual(r.meta, {});
  assert.equal(r.sections.ending, 'The end.');
});

test('reads people, stories as folders of beats in file order, callbacks, moves and endings', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('10-open-the-story/opening.md', '## opening\nHi.');
  w('20-meet-the-people/10-cat.md', '---\nid: cat\nname: Cat\nappears_most: true\n---\n');
  w('20-meet-the-people/10-cat.svg', '<svg viewBox="0 0 64 64"></svg>');
  w('20-meet-the-people/20-ann.md', '---\nid: ann\nname: Ann\n---\n');
  w('30-follow-the-stories/10-one/story.md', '---\nid: one\nname: One\n---\n');
  w('30-follow-the-stories/10-one/story.svg', '<svg viewBox="0 0 64 64"><path d="M1 1"/></svg>');
  w('30-follow-the-stories/10-one/2-later.md', '---\nwith: [ann]\nlives_at: [food]\ncloses: true\n---\n## lead\nB.\n## success\nS2\n## if one/1\nAgain.');
  w('30-follow-the-stories/10-one/1-first.md', '---\nwith: [cat, ann]\nlives_at: [green, corner]\nafter: [two/1]\n---\n## lead\nA.\n## lines\n- x\n- y\n- z\n## success\nS\n## slip\nL\n## fail\nF\n## recap\nR');
  w('40-choose-moves/10-squat.md', '---\nid: squat\nname: Squats\nseconds: 40\ndo: 5 squats.\n---\n## swap\nChair.\n## lines\n- a\n- b\n- c');
  w('50-end-the-story/10-a.md', '---\nid: a\nname: A\nclosed: [one]\nmin_closed: 1\nmin_avg: 1.5\nlean: x\n---\n## ending\nEnd.');
  const s = readStory(d);
  assert.deepEqual(s.people.map((p) => [p.id, p.appearsMost, !!p.icon]), [['cat', true, true], ['ann', false, false]]);
  const one = s.stories[0];
  assert.equal(one.id, 'one');
  assert.match(one.icon, /^<svg/);
  assert.deepEqual(one.beats.map((b) => b.key), ['one/1', 'one/2']);
  assert.deepEqual(one.beats[0].with, ['cat', 'ann']);
  assert.deepEqual(one.beats[0].livesAt, ['green', 'corner']);
  assert.deepEqual(one.beats[0].after, ['two/1']);
  assert.equal(one.beats[0].closes, false);
  assert.equal(one.beats[1].closes, true);
  assert.deepEqual(one.beats[0].levels, { success: 'S', slip: 'L', fail: 'F' });
  assert.deepEqual(one.beats[1].callbacks, [{ when: 'one/1', text: 'Again.' }]);
  assert.equal(s.exercises[0].swap, 'Chair.');
  assert.deepEqual(s.endings[0].closed, ['one']);
  assert.equal(s.endings[0].minClosed, 1);
  assert.deepEqual(s.endings[0].unknownKeys, ['lean']);
  assert.equal(s.opening.opening, 'Hi.');
});

test('reads storylet settings: needs, sets, promise, and a loose story', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('30-follow-the-stories/05-cat/story.md', '---\nid: cat\nname: Cat\nkind: loose\n---\n');
  w('30-follow-the-stories/05-cat/1-out.md', '---\nwith: [cat]\nlives_at: [corner]\nneeds: [round >= 2, met ann, not cat-out]\nsets: [cat-out]\n---\n## promise\nFollow it.\n## lead\nA.');
  const c = readStory(d).stories[0];
  assert.equal(c.loose, true);
  assert.deepEqual(c.beats[0].needs, ['round >= 2', 'met ann', 'not cat-out']);
  assert.deepEqual(c.beats[0].sets, ['cat-out']);
  assert.equal(c.beats[0].promise, 'Follow it.');
});

test("a storylet's icon is the drawing beside its file", () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('30-follow-the-stories/05-cat/story.md', '---\nid: cat\nname: Cat\nkind: loose\n---\n');
  w('30-follow-the-stories/05-cat/1-out.md', '---\nwith: [cat]\n---\n## lead\nA.');
  w('30-follow-the-stories/05-cat/1-out.svg', '<svg viewBox="0 0 64 64"></svg>');
  assert.equal(readStory(d).stories[0].beats[0].icon, '<svg viewBox="0 0 64 64"></svg>');
});

test('reads micro-events: arcs are folders with an arc.md, each fragment has its settings, a text and the drawing beside it', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('37-chain-the-fragments/10-stack/arc.md', '---\nid: stack\nname: The stack\n---\n');
  w('37-chain-the-fragments/10-stack/2-taller.md', '---\nid: stack-2\nat: development\nfits: [books, food]\nwith: [bea]\nneeds: [met teo]\ntakes: [stack]\nafter: [stack-1]\nsets: [stack-grew]\n---\n## text\nTaller.');
  w('37-chain-the-fragments/10-stack/1-first.md', '---\nid: stack-1\nat: opening\nfits: [corner]\ngives: [stack]\narcs: [stack, other]\nsettles: yes\n---\n## text\nFirst.\n\nSecond paragraph.');
  w('37-chain-the-fragments/10-stack/1-first.svg', '<svg viewBox="0 0 64 64"></svg>');
  const s = readStory(d);
  assert.deepEqual(s.arcs.map((a) => [a.id, a.name]), [['stack', 'The stack']]);
  assert.deepEqual(s.fragments.map((f) => f.id), ['stack-1', 'stack-2'], 'in file order');
  const [a, b] = s.fragments;
  assert.deepEqual(a.arcs, ['stack', 'other']);
  assert.deepEqual(b.arcs, ['stack'], 'with no "arcs:", the arc whose folder it is in');
  assert.equal(a.at, 'opening');
  assert.deepEqual(a.fits, ['corner']);
  assert.deepEqual(a.gives, ['stack']);
  assert.equal(a.settles, true);
  assert.equal(b.settles, false);
  assert.equal(a.text, 'First.\n\nSecond paragraph.');
  assert.match(a.icon, /^<svg/);
  assert.equal(b.icon, '');
  assert.deepEqual([b.with, b.needs, b.takes, b.after, b.sets], [['bea'], ['met teo'], ['stack'], ['stack-1'], ['stack-grew']]);
  assert.match(a.file, /37-chain-the-fragments\/10-stack\/1-first\.md$/);
});

test('with no micro-event folder at all, fragments and arcs are not there (older writing still reads)', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const s = readStory(d);
  assert.equal(s.fragments, undefined);
  assert.equal(s.arcs, undefined);
});

test('reads the new format: scene, glimpse, more, names, opens, gives, takes and the source; tone and notes; how a person is seen; things', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('20-meet-the-people/20-teo.md', "---\nid: teo\nname: Teo\nseen_as: a man in a green apron\n---\n");
  w('25-carry-the-things/10-envelope.md', '---\nid: envelope\nname: An envelope\n---\n\nA sealed envelope with\na coffee ring.\n');
  w('25-carry-the-things/10-envelope.svg', '<svg viewBox="0 0 64 64"></svg>');
  w('25-carry-the-things/README.md', 'Not a thing.');
  w('30-follow-the-stories/11-papers/story.md', '---\nid: papers\nname: Papers\ntone: kind\n---\n\n## why it is here\n\nBecause.\n\n## what the player should feel\n\nCurious.\n\n## goals for the writing\n\n- One.\n- Two.\n');
  w('30-follow-the-stories/11-papers/1-a.md', '---\nwith: [teo]\nlives_at: [food]\nopens: [mailbox, boat]\nnames: [teo]\ngives: [envelope]\ntakes: [key]\nsource: Collyer brothers\nby: Wikipedia\nread_more: https://en.wikipedia.org/wiki/Collyer_brothers\ndrawn_from: He kept newspapers: years of them.\n---\n## promise\nP.\n## glimpse\nG.\n## scene\nYou are here.\n\n"Teo," she says.\n## more\nM.\n## if fail\nLate.\n## recap\nR.');
  w('30-follow-the-stories/11-papers/2-old.md', '---\nwith: [teo]\n---\n## lead\nA.\n## success\nS');
  const s = readStory(d);
  assert.equal(s.people[0].seenAs, 'a man in a green apron');
  assert.deepEqual(s.things, [{ id: 'envelope', name: 'An envelope', text: 'A sealed envelope with a coffee ring.', icon: '<svg viewBox="0 0 64 64"></svg>', file: '25-carry-the-things/10-envelope.md' }]);
  const a = s.stories[0];
  assert.equal(a.tone, 'kind');
  assert.deepEqual(a.notes, { why: 'Because.', feel: 'Curious.', goals: ['One.', 'Two.'] });
  const b = a.beats[0];
  assert.equal(b.isScene, true);
  assert.deepEqual([b.glimpse, b.scene, b.more, b.recap], ['G.', 'You are here.\n\n"Teo," she says.', 'M.', 'R.']);
  assert.deepEqual([b.opens, b.names, b.gives, b.takes], [['mailbox', 'boat'], ['teo'], ['envelope'], ['key']]);
  assert.deepEqual([b.source, b.by, b.readMore, b.drawnFrom], ['Collyer brothers', 'Wikipedia', 'https://en.wikipedia.org/wiki/Collyer_brothers', 'He kept newspapers: years of them.']);
  assert.deepEqual(b.callbacks, [{ when: 'fail', text: 'Late.' }]);
  assert.equal(a.beats[1].isScene, false, 'an old beat stays an old beat');
});

test('a storylet that names a source but has no scene yet is still the new kind, so the check can say what it lacks', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('30-follow-the-stories/11-a/story.md', '---\nid: a\nname: A\n---\n');
  w('30-follow-the-stories/11-a/1-a.md', '---\nsource: X\n---\n## glimpse\nG.');
  const b = readStory(d).stories[0].beats[0];
  assert.equal(b.isScene, true); assert.equal(b.scene, '');
});

test('a goal has its own sentences for reached, missed and late, and can need something', () => {
  const d = mkdtempSync(join(tmpdir(), 'story-'));
  const w = (p, t) => { mkdirSync(join(d, p, '..'), { recursive: true }); writeFileSync(join(d, p), t); };
  w('35-set-goals/10-a.md', '---\nid: a\nkind: corner\nshort: a\nneeds: [carrying envelope]\n---\n## line\nL.\n## reached\nYou did.\n## missed\nYou did not.\n## late\nLate.');
  const g = readStory(d).goals[0];
  assert.deepEqual([g.reached, g.missed, g.late, g.needs], ['You did.', 'You did not.', 'Late.', ['carrying envelope']]);
});
