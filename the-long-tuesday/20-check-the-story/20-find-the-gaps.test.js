import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTheGaps, iconProblem, LEVELS, PLACE_KINDS } from './20-find-the-gaps.js';
import { smallStory, ICON, beat } from './20-a-small-story.fixture.js';

const gapsOf = (s) => findTheGaps(s).gaps.map((g) => g.what);
const has = (s, ...res) => gapsOf(s).some((w) => res.every((re) => re.test(w)));

test('a complete story has no gaps and counts its storylets and who comes back', () => {
  const r = findTheGaps(smallStory());
  assert.deepEqual(r.gaps, []);
  assert.equal(r.beatCount, 6);
  assert.equal(r.withSource, 6);
  assert.deepEqual(r.appearances, { cat: 4, ann: 2, bob: 2 });
  assert.deepEqual(r.unused, []);
});

test('LEVELS are success, slip, fail in that order, and the place kinds are the map\'s', () => {
  assert.deepEqual(LEVELS, ['success', 'slip', 'fail']);
  assert.ok(PLACE_KINDS.includes('corner') && PLACE_KINDS.length === 10);
});

test('a person nobody has heard of, in "with", is flagged', () => {
  const s = smallStory();
  s.stories[0].beats[0].with.push('zed');
  assert.ok(has(s, /one\/1/, /zed/));
});

test('a place kind that is not on the list, or none at all, is flagged', () => {
  const s = smallStory();
  s.stories[0].beats[0].livesAt = ['moon'];
  s.stories[0].beats[1].livesAt = [];
  assert.ok(has(s, /one\/1/, /moon/));
  assert.ok(has(s, /one\/2/, /lives_at/));
});

test('somebody in one storylet must come back; somebody in none yet is listed, not refused', () => {
  const s = smallStory();
  s.people.push({ id: 'dot', name: 'Dot', seenAs: 'a girl', icon: ICON(10), file: 'p/dot.md' });
  assert.deepEqual(gapsOf(s), []);
  assert.deepEqual(findTheGaps(s).unused, ['dot']);
  s.stories[0].beats[0].with.push('dot');
  assert.ok(has(s, /dot/, /come back/));
});

test('every story closes: its last beat says closes, and no earlier beat does', () => {
  const s = smallStory();
  s.stories[0].beats[2].closes = false;
  s.stories[1].beats[0].closes = true;
  assert.ok(has(s, /one/, /last beat/));
  assert.ok(has(s, /two\/1/, /closes/));
});

test('an arc needs at least two storylets', () => {
  const s = smallStory();
  s.stories[0].beats = s.stories[0].beats.slice(0, 1);
  s.stories[0].beats[0].closes = true;
  assert.ok(has(s, /one/, /at least 2 storylets/));
});

test('every beat can be reached: "after" must name a real beat, and no two stories may wait on each other', () => {
  const s = smallStory();
  s.stories[1].beats[1].after = ['one/9'];
  assert.ok(has(s, /two\/2/, /one\/9/));
  const t = smallStory();
  t.stories[0].beats[1].after = ['two/2']; // one/2 waits on two/2, which waits on one/1: fine
  assert.deepEqual(gapsOf(t), []);
  t.stories[0].beats[0].after = ['two/2']; // one/1 waits on two/2, which waits on one/1: stuck
  assert.ok(has(t, /can never be reached|cannot be finished|nothing can open/));
});

test('a callback ("## if story/n") must name a real beat', () => {
  const s = smallStory();
  s.stories[1].beats[1].callbacks.push({ when: 'nope/1', text: 'x' });
  assert.ok(has(s, /two\/2/, /nope\/1/));
});

test('no em dashes or en dashes anywhere a player reads or hears', () => {
  const s = smallStory();
  s.stories[0].beats[0].scene += ' A cat \u2014 on the fridge.';
  s.opening.opening = 'Tuesday \u2013 again.';
  s.exercises[0].lines[1] = 'Down \u2014 up.';
  assert.ok(has(s, /one\/1/, /dash/));
  assert.ok(has(s, /opening/, /dash/));
  assert.ok(has(s, /squat/, /dash/));
});

test('a person or story icon must be a plain drawing', () => {
  const s = smallStory();
  s.people[1].icon = '';
  s.stories[0].icon = '<svg viewBox="0 0 64 64"><script>x</script></svg>';
  assert.ok(has(s, /ann/, /icon/));
  assert.ok(has(s, /one/, /icon/));
  assert.equal(iconProblem('<svg viewBox="0 0 1 1"><image href="http://x"/></svg>') !== null, true);
});

test('ids are not used twice, for people or stories', () => {
  const s = smallStory();
  s.people[2].id = 'ann';
  s.stories[1].id = 'one';
  assert.ok(has(s, /ann/, /twice/));
  assert.ok(has(s, /one/, /twice/));
});

test('moves: at least one, each with a name, seconds, what to do, a swap and three lines', () => {
  const s = smallStory();
  Object.assign(s.exercises[0], { swap: '', seconds: 0, lines: [] });
  assert.ok(has(s, /squat/, /swap/));
  assert.ok(has(s, /squat/, /seconds/));
  assert.ok(has(s, /squat/, /lines/));
  const t = smallStory();
  t.exercises = [];
  assert.ok(has(t, /move/));
});

test('endings: at least one, known stories only, numbers that are numbers, no typos, and a fallback last', () => {
  const s = smallStory();
  s.endings[0].closed = ['three'];
  s.endings[1].minClosed = 'two';
  s.endings[1].unknownKeys = ['min_close'];
  s.endings[2].minClosed = 1;
  assert.ok(has(s, /both/, /three/));
  assert.ok(has(s, /some/, /min_closed/, /number/));
  assert.ok(has(s, /min_close\b/));
  assert.ok(has(s, /fallback/));
  const t = smallStory();
  t.endings = [t.endings[2]];
  assert.deepEqual(gapsOf(t), []);
  t.endings = [];
  assert.ok(has(t, /at least one ending/));
});

test('an ending says what it is drawn from, as a storylet does', () => {
  for (const [more, re] of [[{ source: '' }, /"source"/], [{ by: '' }, /"by"/], [{ readMore: '' }, /"read_more"/], [{ readMore: 'http://example.org' }, /https/], [{ drawnFrom: ' ' }, /"drawn_from"/]]) {
    const s = smallStory();
    Object.assign(s.endings[1], more);
    assert.ok(has(s, /ending some/, re), String(re));
  }
});

// ---- storylets ----
const looseStory = () => {
  const s = smallStory();
  s.stories.push({ id: 'cat', name: 'Cat', loose: true, tone: 'plain', notes: { why: 'Why.', feel: 'Feel.', goals: ['Goal.'] }, icon: ICON(11), file: 's/cat/story.md', beats: [
    beat('cat', 1, { with: ['cat'], needs: ['round >= 2'], sets: ['cat-out'], promise: 'Follow it.' }),
    beat('cat', 2, { with: ['cat'], needs: ['cat-out', 'met ann', 'visited water', 'one/1 at fail', 'closed two', 'not cat-out', 'minutes >= 5', 'goals met >= 1'], promise: 'Again.' }),
  ] });
  return s;
};

test('loose storylets need no close and only one beat; their people count', () => {
  const s = looseStory();
  assert.deepEqual(gapsOf(s), []);
  assert.equal(findTheGaps(s).appearances.cat, 6);
});

test('a "needs" that cannot be read, or names an unknown flag, person, place, story or beat, is flagged', () => {
  const s = looseStory();
  s.stories[2].beats[1].needs = ['cat-in', 'met zed', 'visited moon', 'closed nope', 'nope/1 at fail', 'round is high'];
  for (const re of [/cat-in/, /zed/, /moon/, /nope/, /nope\/1/, /round is high/]) assert.ok(has(s, /cat\/2/, re), String(re));
});

test('every storylet states its promise: a short line saying what going there does', () => {
  const s = looseStory();
  s.stories[0].beats[0].promise = '';
  assert.ok(has(s, /one\/1/, /promise/));
});

test('a callback can be any condition, and is checked like one', () => {
  const s = looseStory();
  s.stories[0].beats[1].callbacks = [{ when: 'visited water', text: 'Wet.' }, { when: 'met zed', text: 'x' }];
  assert.ok(has(s, /one\/2/, /zed/));
  assert.equal(gapsOf(s).filter((g) => /water/.test(g)).length, 0);
});

const goal = (id, extra = {}) => ({ id, thing: 'one', kind: '', short: 's', line: 'l', reached: 'R.', missed: 'M.', file: id + '.md', ...extra });
const goals = (n) => Array.from({ length: n }, (_, i) => goal('g' + i, i % 2 ? { thing: '', kind: 'green' } : {}));
test('goals: twelve good ones are fine', () => {
  assert.deepEqual(findTheGaps({ ...smallStory(), goals: goals(12) }).gaps, []);
});
test('goals: no line, no short, unknown thing, unknown kind, both or neither target, too few', () => {
  const bad = [goal('x1', { line: '' }), goal('x2', { short: '' }), goal('x3', { thing: 'zzz' }), goal('x4', { thing: '', kind: 'moonbase' }), goal('x5', { kind: 'green' }), goal('x6', { thing: '' })];
  const msgs = findTheGaps({ ...smallStory(), goals: bad }).gaps.map((g) => g.what).join('\n');
  for (const id of ['x1', 'x2', 'x3', 'x4', 'x5', 'x6']) assert.match(msgs, new RegExp(`goal ${id}`));
  assert.match(msgs, /only 6 goals/);
});
test('goals: an id used twice is flagged', () => {
  assert.match(findTheGaps({ ...smallStory(), goals: [...goals(12), goal('g0')] }).gaps.map((g) => g.what).join('\n'), /goal g0: id used twice/);
});
test('goals: every goal needs its "reached" and "missed" sentences, a timed one "late"; a choice goal a short promise and a payoff', () => {
  const bad = [goal('n', { reached: '', missed: '' }), goal('t', { leg: 'timed' }), goal('c1', { leg: 'choice' }), goal('c2', { leg: 'choice', promise: 'one two three four five six seven eight nine', payoff: 'p' }), goal('l', { leg: 'weird' })];
  const msgs = findTheGaps({ ...smallStory(), goals: [...goals(12), ...bad] }).gaps.map((g) => g.what).join('\n');
  assert.match(msgs, /goal n: no "reached"/); assert.match(msgs, /goal n: no "missed"/); assert.match(msgs, /goal t: no "late"/); assert.match(msgs, /goal c1: a choice goal needs a "promise"/);
  assert.match(msgs, /goal c1: a choice goal needs a "payoff"/); assert.match(msgs, /goal c2: the promise is more than 8 words/); assert.match(msgs, /goal l: "leg: weird"/);
});

test('sifting: "noticed" must name a pattern; a shape no storylet waits on is not a gap', () => {
  const s = looseStory();
  s.stories[2].beats[0].needs = ['noticed always-water'];
  assert.deepEqual(gapsOf(s), []);
  s.stories[2].beats[0].needs = ['noticed moonwalk', 'noticed ann-twice'];
  assert.ok(has(s, /cat\/1/, /moonwalk is not a pattern/));
  assert.ok(!has(s, /cat\/1/, /ann-twice/));
});

test('every storylet has its own icon, a plain drawing beside its file', () => {
  const s = looseStory();
  s.stories[0].beats[1].icon = '';
  s.stories[2].beats[0].icon = '<svg viewBox="0 0 1 1"><script/></svg>';
  assert.ok(has(s, /one\/2/, /no icon, draw it as 30-follow-the-stories\/one\/2\.svg/));
  assert.ok(has(s, /cat\/1/, /icon must be a plain drawing/));
});
