// Why a storylet can or cannot come up right now. state: 'active' (it waits at one of the places on offer, or is being played), 'played',
// 'available' (everything it asks for holds, and the game put others forward) or 'waiting'. conditions: everything it asks for, in plain
// words, whether that holds now, and whether it is a trigger (the player does it with their body: arriving at or running past a kind of
// place, turning back, standing still) or something that has to have happened already. Pure.
import { available, beatOf, holds, storyOf } from './30-play-the-session.js';
import { parseCondition } from './05-read-a-condition.js';
import { hasToBeOpened } from './77-open-the-arcs.js';
import { PATTERNS } from './06-sift-the-log.js';

const pattern = (name) => PATTERNS.find((p) => p.name === name);
export function isTrigger(text) {
  const c = parseCondition(text);
  if (!c) return false;
  if (c.type === 'passed' || c.type === 'visited' || c.type === 'level') return true;
  return c.type === 'noticed' && !!(pattern(c.pattern) || {}).trigger;
}

export function sayCondition(c, story) {
  const person = (id) => (story.people.find((p) => p.id === id) || { name: id }).name;
  const arc = (id) => (story.stories.find((s) => s.id === id) || { name: id }).name;
  const thing = (id) => ((story.things || []).find((t) => t.id === id) || { name: id }).name;
  switch (c.type) {
    case 'not': return `not: ${sayCondition(c.inner, story)}`;
    case 'played': return `${c.key} has been played`;
    case 'at': return `${c.key} was reached ${{ success: 'at the pace', slip: 'at less than the pace', fail: 'slowly' }[c.level]}`;
    case 'closed': return `the arc "${arc(c.story)}" is finished`;
    case 'opening': return `the walk began with the opening "${((story.openings || []).find((o) => o.id === c.opening) || { name: c.opening }).name}"`;
    case 'opened': return `the arc "${arc(c.story)}" has been opened`;
    case 'met': return `${person(c.person)} has appeared in a scene`;
    case 'named': return `the player has learned the name ${person(c.person)}`;
    case 'carrying': return `the player is carrying ${thing(c.thing)}`;
    case 'visited': return `the player has stopped at a place of the kind "${c.kind}"`;
    case 'passed': return `the player has run past a place of the kind "${c.kind}"`;
    case 'round': return `this is place number ${c.n} or later`;
    case 'minutes': return `${c.n} minutes or more have passed`;
    case 'goals': return `${c.n} or more goals were ${c.status}`;
    case 'noticed': return (pattern(c.pattern) || {}).says || `${person(c.pattern.replace(/-twice$/, ''))} was met at two different kinds of place`;
    case 'level': return `this place is reached ${{ success: 'at your pace', slip: 'at less than your pace', fail: 'slowly' }[c.level]}`;
    case 'flag': return `"${c.flag}" has been set by a storylet`;
    default: return '';
  }
}

export function explainStorylet(session, story, key, now = Date.now()) {
  const b = beatOf(story, key);
  const s = storyOf(story, key);
  const told = session.phase === 'found' && !!session.last && session.last.key === key;
  const here = told || session.current === key;
  const conditions = [];
  const add = (text) => { const c = parseCondition(text); conditions.push({ text, says: c ? sayCondition(c, story) : text, holds: holds(text, session, story, now), trigger: isTrigger(text) }); };
  const kinds = b.livesAt || [];
  conditions.push({ text: `lives_at: ${kinds.join(', ')}`, says: `the player goes to a place of the kind ${kinds.map((k) => `"${k}"`).join(' or ')}`, holds: here, trigger: true });
  if (hasToBeOpened(story, s.id)) add(`opened ${s.id}`);
  if (!s.loose && b.n > 1) add(`played ${s.id}/${b.n - 1}`);
  for (const k of b.after || []) add(`played ${k}`);
  for (const t of b.takes || []) add(`carrying ${t}`);
  for (const n of b.needs || []) add(n);
  const done = (session.done || []).some((d) => d.key === key);
  const offered = session.phase === 'choose' && (session.offer || []).includes(key);
  const state = here || (offered && !done) ? 'active' : done ? 'played' : available(session, story, now).includes(key) ? 'available' : 'waiting';
  return { key, arc: s.id, state, conditions };
}
export const explainStory = (session, story, now = Date.now()) => story.stories.flatMap((s) => s.beats.map((b) => explainStorylet(session, story, b.key, now)));
