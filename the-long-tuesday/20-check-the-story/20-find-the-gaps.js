// Finds every piece of writing that is missing or cannot be played. Pure: works in Node and in the browser.
export const LEVELS = ['success', 'slip', 'fail'];
// The kinds of real place a beat can happen at. The map tiles use the same words (60-map-the-city).
export const PLACE_KINDS = ['green', 'water', 'transit', 'faith', 'books', 'civic', 'food', 'square', 'art', 'corner'];
export const MIN_BEATS = 3;
// For the last release of the rewrite: true makes every old beat, micro-event and goal without its own sentences a gap, so nothing old ships.
export const REFUSE_OLD = false;
import { parseCondition } from '../30-tell-the-story/05-read-a-condition.js';
import { patternExists, PATTERNS } from '../30-tell-the-story/06-sift-the-log.js';
import { findFragmentGaps } from './22-find-the-fragment-gaps.js';
import { findSceneGaps, stillToWrite, reachable, MIN_SCENES } from './24-find-the-scene-gaps.js';

// An icon is a plain SVG drawing: it has a viewBox and nothing that runs or loads from outside.
export function iconProblem(icon) {
  if (typeof icon !== 'string' || icon.trim() === '') return 'none';
  if (!/^<svg[\s>]/.test(icon.trim()) || !/<\/svg>\s*$/.test(icon)) return 'is not an <svg> drawing';
  if (!/^<svg[^>]*\sviewBox="/.test(icon.trim())) return 'has no viewBox';
  if (/<script|<foreignObject|<image|<style|\son[a-z]+\s*=/i.test(icon)) return 'must be a plain drawing: no scripts, handlers, pictures or styles';
  if (/(href|src)\s*=\s*"(?!#)/i.test(icon)) return 'must not load anything from outside';
  return null;
}

const blank = (s) => typeof s !== 'string' || s.trim() === '';
const DASH = /[\u2013\u2014]/;

export function findTheGaps(story, { refuseOld = REFUSE_OLD } = {}) {
  const gaps = [];
  const gap = (where, what) => gaps.push({ where, what });
  const noDash = (where, who, texts) => {
    for (const t of texts) if (typeof t === 'string' && DASH.test(t)) { gap(where, `${who}: has an em dash or en dash; the voice stumbles on it, so use a comma or a full stop`); return; }
  };
  const people = story.people || [];
  const stories = story.stories || [];

  const o = story.opening || {};
  if (blank(o.opening)) gap(o.file || 'opening', 'the opening text is missing');
  noDash(o.file || 'opening', 'the opening', [o.opening]);

  const personIds = new Set();
  for (const p of people) {
    if (blank(p.id)) { gap(p.file, 'a person has no id'); continue; }
    if (personIds.has(p.id)) gap(p.file, `person ${p.id}: id used twice`);
    personIds.add(p.id);
    if (blank(p.name)) gap(p.file, `person ${p.id}: no name`);
    const ip = iconProblem(p.icon);
    if (ip === 'none') gap(p.file, `person ${p.id}: no icon, draw it as ${String(p.file || `${p.id}.md`).replace(/\.md$/, '.svg')}`);
    else if (ip) gap(p.file, `person ${p.id}: icon ${ip}`);
    noDash(p.file, `person ${p.id}`, [p.name, p.seenAs]);
  }

  const storyIds = new Set();
  const beatKeys = new Set();
  const flagsSet = new Set();
  for (const s of stories) for (const b of s.beats || []) { beatKeys.add(b.key); for (const f of b.sets || []) flagsSet.add(f); }
  for (const f of story.fragments || []) for (const x of f.sets || []) flagsSet.add(x);
  const allStoryIds = new Set(stories.map((s) => s.id));
  const thingIds = new Set((story.things || []).map((t) => t.id));
  // A condition a writer wrote: it must read as one of the forms, and name things that exist.
  const conditionProblem = (text, { inIf = false } = {}) => {
    const c = parseCondition(text);
    if (!c) return `"${text}" is not a condition (use: story/n, story/n at fail, closed story, met person, visited kind, round >= N, minutes >= N, goals met >= N, named person, carrying thing, opened arc, passed kind, a flag, or not ...)`;
    const inner = c.type === 'not' ? c.inner : c;
    if ((inner.type === 'played' || inner.type === 'at') && !beatKeys.has(inner.key)) return `"${text}": ${inner.key} is not a beat`;
    if (inner.type === 'level' && !inIf) return `"${text}" says how the player came, which only an "## if" can ask`;
    if (inner.type === 'named' && !personIds.has(inner.person)) return `"${text}": ${inner.person} is nobody in 20-meet-the-people`;
    if (inner.type === 'carrying' && !thingIds.has(inner.thing)) return `"${text}": ${inner.thing} is not a thing in 25-carry-the-things`;
    if (inner.type === 'opened' && !allStoryIds.has(inner.story)) return `"${text}": ${inner.story} is not an arc`;
    if (inner.type === 'passed' && !PLACE_KINDS.includes(inner.kind)) return `"${text}": ${inner.kind} is not a kind of place`;
    if (inner.type === 'closed' && !allStoryIds.has(inner.story)) return `"${text}": ${inner.story} is not a story`;
    if (inner.type === 'met' && !personIds.has(inner.person)) return `"${text}": ${inner.person} is nobody in 20-meet-the-people`;
    if (inner.type === 'visited' && !PLACE_KINDS.includes(inner.kind)) return `"${text}": ${inner.kind} is not a kind of place`;
    if (inner.type === 'noticed' && !patternExists(inner.pattern, personIds)) return `"${text}": ${inner.pattern} is not a pattern (use: ${PATTERNS.map((p) => p.name).join(', ')})`;
    if (inner.type === 'flag' && !flagsSet.has(inner.flag)) return `"${text}": no storylet "sets" the flag ${inner.flag}`;
    return null;
  };
  const appearances = Object.fromEntries(people.map((p) => [p.id, 0]));
  const storiesOf = Object.fromEntries(people.map((p) => [p.id, new Set()]));
  const inScenes = new Set();
  let passageTotal = 0;
  let passageDone = 0;

  for (const s of stories) {
    if (blank(s.id)) { gap(s.file, 'a story has no id in its story.md'); continue; }
    if (storyIds.has(s.id)) gap(s.file, `story ${s.id}: id used twice`);
    storyIds.add(s.id);
    if (blank(s.name)) gap(s.file, `story ${s.id}: no name`);
    const ip = iconProblem(s.icon);
    if (ip === 'none') gap(s.file, `story ${s.id}: no icon, draw it as story.svg beside story.md`);
    else if (ip) gap(s.file, `story ${s.id}: icon ${ip}`);
    noDash(s.file, `story ${s.id}`, [s.name]);
    const beats = s.beats || [];
    const newArc = beats.some((b) => b.isScene);
    if (!s.loose && newArc && beats.length < MIN_SCENES) gap(s.file, `arc ${s.id}: needs at least ${MIN_SCENES} storylets, has ${beats.length}`);
    if (!s.loose && !newArc && beats.length < MIN_BEATS) gap(s.file, `story ${s.id}: needs at least ${MIN_BEATS} beats, has ${beats.length}`);
    if (s.loose && !beats.length) gap(s.file, `story ${s.id}: a loose story needs at least one storylet`);
    beats.forEach((b, i) => {
      const w = b.file;
      const k = b.key;
      const last = i === beats.length - 1;
      if (!s.loose && last && !b.closes) gap(w, `story ${s.id}: its last beat (${k}) must say "closes: true", so the story can finish`);
      if ((s.loose || !last) && b.closes) gap(w, `beat ${k}: says "closes: true" but is not the last beat of ${s.id}`);
      if (!b.isScene) {
        for (const part of ['lead', 'recap']) { passageTotal += 1; if (blank(b[part])) gap(w, `beat ${k}: no "${part}"`); else passageDone += 1; }
        for (const lv of LEVELS) { passageTotal += 1; if (blank(b.levels && b.levels[lv])) gap(w, `beat ${k}: no "${lv}" writing`); else passageDone += 1; }
        if ((b.lines || []).length < 3) gap(w, `beat ${k}: needs at least 3 "lines" to speak on the way`);
      }
      const lives = b.livesAt || [];
      if (!lives.length) gap(w, `beat ${k}: no "lives_at" (the kinds of real place it happens at, from: ${PLACE_KINDS.join(', ')})`);
      for (const kind of lives) if (!PLACE_KINDS.includes(kind)) gap(w, `beat ${k}: "lives_at: ${kind}" is not a kind of place (use: ${PLACE_KINDS.join(', ')})`);
      for (const who of b.with || []) {
        if (!personIds.has(who)) gap(w, `beat ${k}: "with: ${who}" is nobody in 20-meet-the-people`);
        else { appearances[who] += 1; if (b.isScene) inScenes.add(who); storiesOf[who].add(s.id); }
      }
      for (const a of b.after || []) if (!beatKeys.has(a)) gap(w, `beat ${k}: "after: ${a}" is not a beat (write it as story-id/number)`);
      if (b.icon !== undefined) {
        const ip = iconProblem(b.icon);
        if (ip === 'none') gap(w, `beat ${k}: no icon, draw it as ${String(w).replace(/\.md$/, '.svg')}`);
        else if (ip) gap(w, `beat ${k}: icon ${ip}`);
      }
      if (!b.isScene && b.promise !== undefined && blank(b.promise)) gap(w, `beat ${k}: no "promise" (one short line saying what going there does)`);
      for (const n of b.needs || []) { const pr = conditionProblem(n); if (pr) gap(w, `beat ${k}: needs ${pr}`); }
      for (const c of b.callbacks || []) {
        const pr = conditionProblem(c.when, { inIf: true });
        if (pr) gap(w, `beat ${k}: "## if ${c.when}": ${pr}`);
        if (blank(c.text)) gap(w, `beat ${k}: "## if ${c.when}" has no words`);
      }
      if (!b.isScene) noDash(w, `beat ${k}`, [b.promise, b.lead, b.recap, ...(b.lines || []), ...LEVELS.map((lv) => b.levels && b.levels[lv]), ...(b.callbacks || []).map((c) => c.text)]);
    });
  }
  const reached = reachable(stories);
  for (const s of stories) for (const b of s.beats || []) if (!b.isScene && !reached.has(b.key)) gap(b.file, `beat ${b.key}: can never be reached, because what it waits for never comes, or waits on it in turn`);

  for (const p of people) {
    if (!p.id) continue;
    // Somebody in the new storylets has to be in two of them; it may be the same arc.
    if (inScenes.has(p.id)) { if (appearances[p.id] < 2) gap(p.file, `person ${p.id}: must come back, in at least two storylets (now ${appearances[p.id]})`); } else if (appearances[p.id] < 2 || storiesOf[p.id].size < 2) gap(p.file, `person ${p.id}: must come back, in at least two beats of at least two stories (now ${appearances[p.id]} beat(s), ${storiesOf[p.id].size} stor${storiesOf[p.id].size === 1 ? 'y' : 'ies'})`);
  }
  const most = people.filter((p) => p.appearsMost);
  if (people.length && most.length !== 1) gap('20-meet-the-people/', `exactly one person must say "appears_most: true" (now ${most.length})`);
  for (const m of most) {
    const rival = people.filter((p) => p !== m).reduce((t, p) => Math.max(t, appearances[p.id] || 0), 0);
    if (appearances[m.id] <= rival) gap(m.file, `person ${m.id}: says appears_most, so must be in more beats than anyone else (${appearances[m.id]}, and someone else is in ${rival})`);
  }

  const moves = story.exercises || [];
  if (!moves.length) gap('40-choose-moves/', 'at least one move is needed for lifting');
  const moveIds = new Set();
  for (const e of moves) {
    const w = e.file;
    if (blank(e.id)) { gap(w, 'a move has no id'); continue; }
    if (moveIds.has(e.id)) gap(w, `move ${e.id}: id used twice`);
    moveIds.add(e.id);
    if (blank(e.name)) gap(w, `move ${e.id}: no name`);
    if (!(e.seconds > 0)) gap(w, `move ${e.id}: "seconds" must be a number above 0`);
    if (blank(e.doText)) gap(w, `move ${e.id}: no "do" line saying what to do`);
    if (blank(e.swap)) gap(w, `move ${e.id}: no knee-friendly "swap"`);
    if ((e.lines || []).length < 3) gap(w, `move ${e.id}: needs at least 3 narration "lines"`);
    noDash(w, `move ${e.id}`, [e.name, e.doText, e.swap, ...(e.lines || [])]);
  }

  const endings = story.endings || [];
  if (endings.length < 3) gap('50-end-the-story/', 'at least 3 endings are needed');
  for (const e of endings) {
    if (blank(e.id)) gap(e.file, 'an ending has no id');
    if (blank(e.name)) gap(e.file, `ending ${e.id}: no name`);
    if (blank(e.text)) gap(e.file, `ending ${e.id}: no "ending" text`);
    if (typeof e.minClosed !== 'number') gap(e.file, `ending ${e.id}: min_closed must be a number, not "${e.minClosed}"`);
    if (typeof e.minAvg !== 'number') gap(e.file, `ending ${e.id}: min_avg must be a number, not "${e.minAvg}"`);
    for (const k of e.unknownKeys || []) gap(e.file, `ending ${e.id}: unknown setting "${k}" (check the spelling)`);
    for (const id of e.closed || []) if (!storyIds.has(id)) gap(e.file, `ending ${e.id}: "closed: ${id}" is not a story`);
    noDash(e.file, `ending ${e.id}`, [e.name, e.text]);
  }
  const last = endings[endings.length - 1];
  if (last && ((last.closed || []).length || last.minClosed !== 0 || last.minAvg !== 0)) {
    gap(last.file, `the last ending (${last.id}) must be the fallback: no closed, min_closed or min_avg`);
  }

  if (Array.isArray(story.goals)) {
    const goalIds = new Set();
    if (story.goals.length < 12) gap('35-set-goals/', `only ${story.goals.length} goals: at least 12 are needed so a session rarely repeats`);
    for (const g of story.goals) {
      const w = g.file;
      if (blank(g.id)) { gap(w, 'a goal has no id'); continue; }
      if (goalIds.has(g.id)) gap(w, `goal ${g.id}: id used twice`);
      goalIds.add(g.id);
      if (blank(g.line)) gap(w, `goal ${g.id}: no "line" (the words said at the start of the walk)`);
      if (blank(g.short)) gap(w, `goal ${g.id}: no "short" (a few words for the list)`);
      const leg = g.leg || 'plain';
      if (!['plain', 'timed', 'choice'].includes(leg)) gap(w, `goal ${g.id}: "leg: ${leg}" must be plain, timed or choice`);
      if (leg === 'timed' && blank(g.reached)) for (const k of ['success', 'miss']) if (blank(g[k])) gap(w, `goal ${g.id}: a timed goal needs a "${k}" passage`);
      if (leg === 'choice') {
        if (blank(g.promise)) gap(w, `goal ${g.id}: a choice goal needs a "promise" (a few words shown on its direction)`);
        else if (g.promise.trim().split(/\s+/).length > 8) gap(w, `goal ${g.id}: the promise is more than 8 words`);
        if (blank(g.payoff)) gap(w, `goal ${g.id}: a choice goal needs a "payoff" (what plays on arrival)`);
      }
      const hasThing = !blank(g.thing);
      const hasKind = !blank(g.kind);
      if (hasThing === hasKind) gap(w, `goal ${g.id}: give exactly one of "thing:" (a story's id) or "kind:" (a kind of place)`);
      else if (hasThing && !storyIds.has(g.thing)) gap(w, `goal ${g.id}: "thing: ${g.thing}" is not a story`);
      else if (hasKind && !PLACE_KINDS.includes(g.kind)) gap(w, `goal ${g.id}: "kind: ${g.kind}" is not a kind of place (use: ${PLACE_KINDS.join(', ')})`);
      for (const n of g.needs || []) { const pr = conditionProblem(n); if (pr) gap(w, `goal ${g.id}: needs ${pr}`); }
      noDash(w, `goal ${g.id}`, [g.line, g.short, g.promise, g.payoff, g.success, g.miss, g.reached, g.missed, g.late]);
    }
  }

  // Story sifting: once any storylet waits on a pattern, every pattern the game notices should pay off somewhere.
  const noticedUsed = new Set();
  for (const s of stories) for (const b of s.beats || []) for (const n of b.needs || []) { const c = parseCondition(n); const i = c && (c.type === 'not' ? c.inner : c); if (i && i.type === 'noticed' && c.type !== 'not') noticedUsed.add(i.pattern); }
  if (noticedUsed.size) for (const p of PATTERNS) if (!p.name.includes('<') && !p.unused && !noticedUsed.has(p.name)) gap('30-follow-the-stories/', `pattern ${p.name}: no storylet needs "noticed ${p.name}" (${p.says})`);

  findFragmentGaps(story, { personIds, conditionProblem, iconProblem, PLACE_KINDS, noDash, gap });

  findSceneGaps(story, { gap, noDash, iconProblem });
  const toWrite = stillToWrite(story);
  if (refuseOld) for (const x of toWrite) gap(x.where, x.what);

  const every = stories.flatMap((s) => s.beats || []);
  const withSource = every.filter((b) => !blank(b.source)).length;
  const storylets = { total: every.length, withSource, withoutSource: every.length - withSource, old: every.filter((b) => !b.isScene).length };
  const beatCount = stories.reduce((t, s) => t + (s.beats || []).length, 0);
  return { beatCount, storyCount: stories.length, passageTotal, passageDone, appearances, storylets, toWrite, gaps };
}
