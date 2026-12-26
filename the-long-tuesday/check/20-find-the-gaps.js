// Finds every piece of writing that is missing or cannot be played. Pure: works in Node and in the browser.
export const LEVELS = ['success', 'slip', 'fail'];
// The kinds of real place a beat can happen at. The map tiles use the same words (map).
export const PLACE_KINDS = ['green', 'water', 'transit', 'faith', 'books', 'civic', 'food', 'square', 'art', 'corner'];
import { findOpeningGaps } from './22-find-the-opening-gaps.js';
import { parseCondition } from '../engine/05-read-a-condition.js';
import { patternExists, PATTERNS } from '../engine/06-sift-the-log.js';
import { findSceneGaps, inspirationProblems, MIN_SCENES } from './24-find-the-scene-gaps.js';
import { findWordGaps } from './26-find-the-word-gaps.js';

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

export function findTheGaps(story) {
  const gaps = [];
  const gap = (where, what) => gaps.push({ where, what });
  const noDash = (where, who, texts) => {
    for (const t of texts) if (typeof t === 'string' && DASH.test(t)) { gap(where, `${who}: has an em dash or en dash; the voice stumbles on it, so use a comma or a full stop`); return; }
  };
  const people = story.people || [];
  const stories = story.stories || [];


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
  const allStoryIds = new Set(stories.map((s) => s.id));
  const thingIds = new Set((story.things || []).map((t) => t.id));
  // A condition a writer wrote: it must read as one of the forms, and name things that exist.
  const conditionProblem = (text, { inIf = false } = {}) => {
    const c = parseCondition(text);
    if (!c) return `"${text}" is not a condition (use: story/n, story/n at fail, closed story, met person, visited kind, round >= N, minutes >= N, goals met >= N, named person, carrying thing, opened arc, passed kind, a flag, or not ...)`;
    const inner = c.type === 'not' ? c.inner : c;
    if ((inner.type === 'played' || inner.type === 'at') && !beatKeys.has(inner.key)) return `"${text}": ${inner.key} is not a storylet`;
    if (inner.type === 'level' && !inIf) return `"${text}" says how the player came, which only an "## if" can ask`;
    if (inner.type === 'named' && !personIds.has(inner.person)) return `"${text}": ${inner.person} is nobody in 20-meet-the-people`;
    if (inner.type === 'carrying' && !thingIds.has(inner.thing)) return `"${text}": ${inner.thing} is not a thing in 25-carry-the-things`;
    if (inner.type === 'opening' && !(story.openings || []).some((o) => o.id === inner.opening)) return `"${text}": ${inner.opening} is not an opening`;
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
    if (!s.loose && beats.length < MIN_SCENES) gap(s.file, `arc ${s.id}: needs at least ${MIN_SCENES} storylets, has ${beats.length}`);
    if (s.loose && !beats.length) gap(s.file, `story ${s.id}: a loose story needs at least one storylet`);
    beats.forEach((b, i) => {
      const w = b.file;
      const k = b.key;
      const last = i === beats.length - 1;
      if (!s.loose && last && !b.closes) gap(w, `story ${s.id}: its last beat (${k}) must say "closes: true", so the story can finish`);
      if ((s.loose || !last) && b.closes) gap(w, `beat ${k}: says "closes: true" but is not the last beat of ${s.id}`);
      const lives = b.livesAt || [];
      if (!lives.length) gap(w, `beat ${k}: no "lives_at" (the kinds of real place it happens at, from: ${PLACE_KINDS.join(', ')})`);
      for (const kind of lives) if (!PLACE_KINDS.includes(kind)) gap(w, `beat ${k}: "lives_at: ${kind}" is not a kind of place (use: ${PLACE_KINDS.join(', ')})`);
      for (const who of b.with || []) {
        if (!personIds.has(who)) gap(w, `beat ${k}: "with: ${who}" is nobody in 20-meet-the-people`);
        else appearances[who] += 1;
      }
      for (const a of b.after || []) if (!beatKeys.has(a)) gap(w, `beat ${k}: "after: ${a}" is not a beat (write it as story-id/number)`);
      if (b.icon !== undefined) {
        const ip = iconProblem(b.icon);
        if (ip === 'none') gap(w, `beat ${k}: no icon, draw it as ${String(w).replace(/\.md$/, '.svg')}`);
        else if (ip) gap(w, `beat ${k}: icon ${ip}`);
      }
      for (const n of b.needs || []) { const pr = conditionProblem(n); if (pr) gap(w, `beat ${k}: needs ${pr}`); }
      for (const c of b.callbacks || []) {
        const pr = conditionProblem(c.when, { inIf: true });
        if (pr) gap(w, `beat ${k}: "## if ${c.when}": ${pr}`);
        if (blank(c.text)) gap(w, `beat ${k}: "## if ${c.when}" has no words`);
      }
    });
  }
  // Somebody who is in a storylet comes back in another; it may be the same arc. Somebody in none yet is only listed.
  for (const p of people) if (p.id && appearances[p.id] === 1) gap(p.file, `person ${p.id}: must come back, in at least two storylets (now 1)`);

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
  if (!endings.length) gap('50-end-the-story/', 'at least one ending is needed');
  for (const e of endings) {
    if (blank(e.id)) gap(e.file, 'an ending has no id');
    if (blank(e.name)) gap(e.file, `ending ${e.id}: no name`);
    if (blank(e.text)) gap(e.file, `ending ${e.id}: no "ending" text`);
    if (typeof e.minClosed !== 'number') gap(e.file, `ending ${e.id}: min_closed must be a number, not "${e.minClosed}"`);
    if (typeof e.minAvg !== 'number') gap(e.file, `ending ${e.id}: min_avg must be a number, not "${e.minAvg}"`);
    for (const p of inspirationProblems(e)) gap(e.file, `ending ${e.id}: ${p}`);
    for (const k of e.unknownKeys || []) gap(e.file, `ending ${e.id}: unknown setting "${k}" (check the spelling)`);
    for (const id of e.opening || []) if (!(story.openings || []).some((o) => o.id === id)) gap(e.file, `ending ${e.id}: "opening: ${id}" is not an opening`);
    for (const id of e.closed || []) if (!storyIds.has(id)) gap(e.file, `ending ${e.id}: "closed: ${id}" is not a story`);
    noDash(e.file, `ending ${e.id}`, [e.name, e.text]);
  }
  const last = endings[endings.length - 1];
  if (last && ((last.opening || []).length || (last.closed || []).length || last.minClosed !== 0 || last.minAvg !== 0)) {
    gap(last.file, `the last ending (${last.id}) must be the fallback: no opening, closed, min_closed or min_avg`);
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
      for (const k of ['reached', 'missed', ...(leg === 'timed' ? ['late'] : [])]) if (blank(g[k])) gap(w, `goal ${g.id}: no "${k}" sentence (what the player reads afterwards)`);
      if (leg === 'choice') {
        if (blank(g.promise)) gap(w, `goal ${g.id}: a choice goal needs a "promise" (a few words shown on its direction)`);
        if (blank(g.payoff)) gap(w, `goal ${g.id}: a choice goal needs a "payoff" (what plays on arrival)`);
      }
      const hasThing = !blank(g.thing);
      const hasKind = !blank(g.kind);
      if (hasThing === hasKind) gap(w, `goal ${g.id}: give exactly one of "thing:" (a story's id) or "kind:" (a kind of place)`);
      else if (hasThing && !storyIds.has(g.thing)) gap(w, `goal ${g.id}: "thing: ${g.thing}" is not a story`);
      else if (hasKind && !PLACE_KINDS.includes(g.kind)) gap(w, `goal ${g.id}: "kind: ${g.kind}" is not a kind of place (use: ${PLACE_KINDS.join(', ')})`);
      for (const n of g.needs || []) { const pr = conditionProblem(n); if (pr) gap(w, `goal ${g.id}: needs ${pr}`); }
      noDash(w, `goal ${g.id}`, [g.line, g.short, g.promise, g.payoff, g.reached, g.missed, g.late]);
    }
  }

  findOpeningGaps(story, { gap, noDash, kinds: PLACE_KINDS });
  findSceneGaps(story, { gap, noDash, iconProblem });
  findWordGaps(story, { gap, noDash });
  const every = stories.flatMap((s) => s.beats || []);
  const withInspiration = every.filter((b) => !blank(b.inspiration)).length;
  const unused = people.filter((p) => p.id && !appearances[p.id]).map((p) => p.id);
  return { beatCount: every.length, storyCount: stories.length, withInspiration, appearances, unused, gaps };
}
