import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTheGaps, iconProblem, LEVELS, PLACE_KINDS } from './20-find-the-gaps.js';

const ICON = (r) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}"/></svg>`;
const L = (t) => ({ success: `${t} success`, slip: `${t} slip`, fail: `${t} fail` });
const beat = (story, n, more = {}) => ({ n, key: `${story}/${n}`, with: [], livesAt: ['green'], after: [], closes: false, lead: 'lead', lines: ['1', '2', '3'], levels: L(`${story}/${n}`), recap: 'recap', callbacks: [], icon: '<svg viewBox="0 0 64 64"><path d="M1 1"/></svg>', file: `30-follow-the-stories/${story}/${n}.md`, ...more });

// Two stories of three beats, three people: the cat in four beats, two others in two each.
export function smallStory() {
  return {
    opening: { opening: 'It begins.', recapIntro: 'So far.', recapEmpty: 'Nothing yet.', file: 'opening.md' },
    people: [
      { id: 'cat', name: 'Cat', icon: ICON(5), appearsMost: true, file: 'p/cat.md' },
      { id: 'ann', name: 'Ann', icon: ICON(6), appearsMost: false, file: 'p/ann.md' },
      { id: 'bob', name: 'Bob', icon: ICON(7), appearsMost: false, file: 'p/bob.md' },
    ],
    stories: [
      { id: 'one', name: 'One', icon: ICON(8), file: 's/one/story.md', beats: [beat('one', 1, { with: ['cat', 'ann'] }), beat('one', 2, { with: ['bob'] }), beat('one', 3, { with: ['cat'], closes: true })] },
      { id: 'two', name: 'Two', icon: ICON(9), file: 's/two/story.md', beats: [beat('two', 1, { with: ['ann', 'cat'] }), beat('two', 2, { with: ['bob'], after: ['one/1'], callbacks: [{ when: 'one/2', text: 'Bob again.' }] }), beat('two', 3, { with: ['cat'], closes: true })] },
    ],
    exercises: [{ id: 'squat', name: 'Squats', seconds: 40, doText: 'do', swap: 'swap', lines: ['1', '2', '3'], file: 'm/squat.md' }],
    endings: [
      { id: 'both', name: 'Both', closed: ['one', 'two'], minClosed: 0, minAvg: 0, unknownKeys: [], text: 'both', file: 'e/1.md' },
      { id: 'some', name: 'Some', closed: [], minClosed: 1, minAvg: 0, unknownKeys: [], text: 'some', file: 'e/2.md' },
      { id: 'none', name: 'None', closed: [], minClosed: 0, minAvg: 0, unknownKeys: [], text: 'none', file: 'e/3.md' },
    ],
  };
}
const gapsOf = (s) => findTheGaps(s).gaps.map((g) => g.what);
const has = (s, ...res) => gapsOf(s).some((w) => res.every((re) => re.test(w)));

test('a complete story has no gaps and counts every beat at every level', () => {
  const r = findTheGaps(smallStory());
  assert.deepEqual(r.gaps, []);
  assert.equal(r.beatCount, 6);
  assert.equal(r.passageTotal, 6 * 5, 'lead, three levels and a recap per beat');
  assert.equal(r.passageDone, 30);
  assert.deepEqual(r.appearances, { cat: 4, ann: 2, bob: 2 });
});

test('LEVELS are success, slip, fail in that order, and the place kinds are the map\'s', () => {
  assert.deepEqual(LEVELS, ['success', 'slip', 'fail']);
  assert.ok(PLACE_KINDS.includes('corner') && PLACE_KINDS.length === 10);
});

test('every beat needs all three levels: a missing one is flagged by beat and level', () => {
  const s = smallStory();
  s.stories[0].beats[1].levels.fail = '';
  assert.ok(has(s, /one\/2/, /fail/));
  assert.equal(findTheGaps(s).passageDone, 29);
});

test('every beat needs a lead, three spoken lines and a recap line', () => {
  const s = smallStory();
  Object.assign(s.stories[1].beats[0], { lead: '', lines: ['1'], recap: ' ' });
  assert.ok(has(s, /two\/1/, /lead/));
  assert.ok(has(s, /two\/1/, /lines/));
  assert.ok(has(s, /two\/1/, /recap/));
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

test('every person comes back: in at least two beats of at least two stories', () => {
  const s = smallStory();
  s.stories[1].beats[1].with = []; // Bob now only in story one
  assert.ok(has(s, /bob/, /two stories/));
  const t = smallStory();
  t.people.push({ id: 'dot', name: 'Dot', icon: ICON(10), appearsMost: false, file: 'p/dot.md' });
  assert.ok(has(t, /dot/, /two beats|two stories/));
});

test('the one marked appears_most must appear in more beats than anyone else', () => {
  const s = smallStory();
  s.stories[0].beats[1].with.push('ann');
  s.stories[1].beats[1].with.push('ann'); // Ann now in 4, as many as the cat
  assert.ok(has(s, /cat/, /more beats/));
  const t = smallStory();
  t.people[0].appearsMost = false;
  assert.ok(has(t, /appears_most/));
});

test('every story closes: its last beat says closes, and no earlier beat does', () => {
  const s = smallStory();
  s.stories[0].beats[2].closes = false;
  s.stories[1].beats[0].closes = true;
  assert.ok(has(s, /one/, /last beat/));
  assert.ok(has(s, /two\/1/, /closes/));
});

test('a story needs at least three beats', () => {
  const s = smallStory();
  s.stories[0].beats = s.stories[0].beats.slice(0, 2);
  s.stories[0].beats[1].closes = true;
  assert.ok(has(s, /one/, /at least 3 beats/));
});

test('every beat can be reached: "after" must name a real beat, and no two stories may wait on each other', () => {
  const s = smallStory();
  s.stories[1].beats[1].after = ['one/9'];
  assert.ok(has(s, /two\/2/, /one\/9/));
  const t = smallStory();
  t.stories[0].beats[1].after = ['two/2']; // one/2 waits on two/2, which waits on one/1: fine
  assert.deepEqual(gapsOf(t), []);
  t.stories[0].beats[0].after = ['two/2']; // one/1 waits on two/2, which waits on one/1: stuck
  assert.ok(has(t, /can never be reached/));
});

test('a callback ("## if story/n") must name a real beat', () => {
  const s = smallStory();
  s.stories[1].beats[1].callbacks.push({ when: 'nope/1', text: 'x' });
  assert.ok(has(s, /two\/2/, /nope\/1/));
});

test('no em dashes or en dashes anywhere a player reads or hears', () => {
  const s = smallStory();
  s.stories[0].beats[0].levels.slip = 'A cat \u2014 on the fridge.';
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

test('endings: at least three, known stories only, numbers that are numbers, no typos, and a fallback last', () => {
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
  t.endings = t.endings.slice(1);
  assert.ok(has(t, /at least 3 endings/));
});

// ---- storylets ----
const looseStory = () => {
  const s = smallStory();
  for (const st of s.stories) for (const b of st.beats) Object.assign(b, { needs: [], sets: [], promise: 'Go.' });
  s.stories.push({ id: 'cat', name: 'Cat', loose: true, icon: ICON(11), file: 's/cat/story.md', beats: [
    beat('cat', 1, { with: ['cat'], needs: ['round >= 2'], sets: ['cat-out'], promise: 'Follow it.' }),
    beat('cat', 2, { with: ['cat'], needs: ['cat-out', 'met ann', 'visited water', 'one/1 at fail', 'closed two', 'not cat-out', 'minutes >= 5', 'goals met >= 1'], promise: 'Again.' }),
  ] });
  s.people[1].appearsMost = false;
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

const goal = (id, extra = {}) => ({ id, thing: 'one', kind: '', short: 's', line: 'l', file: id + '.md', ...extra });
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
test('goals: a timed goal needs success and miss, a choice goal needs a short promise and a payoff', () => {
  const bad = [goal('t', { leg: 'timed', success: 'x' }), goal('c1', { leg: 'choice' }), goal('c2', { leg: 'choice', promise: 'one two three four five six seven eight nine', payoff: 'p' }), goal('l', { leg: 'weird' })];
  const msgs = findTheGaps({ ...smallStory(), goals: [...goals(12), ...bad] }).gaps.map((g) => g.what).join('\n');
  assert.match(msgs, /goal t: a timed goal needs a "miss"/); assert.match(msgs, /goal c1: a choice goal needs a "promise"/);
  assert.match(msgs, /goal c1: a choice goal needs a "payoff"/); assert.match(msgs, /goal c2: the promise is more than 8 words/); assert.match(msgs, /goal l: "leg: weird"/);
});

test('sifting: "noticed" must name a pattern; with any noticed in use, every pattern needs a storylet that pays it off', () => {
  const s = looseStory();
  s.stories[2].beats[0].needs = ['noticed always-water'];
  const g = gapsOf(s).join('\n');
  assert.match(g, /pattern dropped-three: no storylet needs "noticed dropped-three"/);
  assert.doesNotMatch(g, /pattern always-water:/);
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
