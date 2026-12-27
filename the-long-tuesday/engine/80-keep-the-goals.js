// Goals: what the player set out for when they turned toward a place, in words written for it. Met: they got there. Dropped: they went somewhere
// else, or ended the walk on the way. No goal has a time limit: nothing on a walk runs out.
// Pure. State lives under session.goals = { current, log }. A session saved before goals existed has none and reads as empty.
import { holds } from './30-play-the-session.js';

export const emptyGoals = () => ({ current: null, log: [] });
export const goalsOf = (session) => {
  const g = (session && session.goals) || {};
  return { current: typeof g.current === 'string' ? g.current : null, log: Array.isArray(g.log) ? g.log : [] };
};
const storyGoals = (story) => (Array.isArray(story.goals) ? story.goals : []);
const goalById = (story, id) => storyGoals(story).find((g) => g.id === id) || null;
const with_ = (session, goals) => ({ ...session, goals });

// A goal points at one thing (where it waits) or at one kind of place. option: { thing, kind } as offered while walking.
// option.thing is the storylet waiting there (story/n); a goal with thing: names the story.
export const pointsAt = (goal, option) => (goal.thing ? option.thing === goal.thing || String(option.thing).startsWith(`${goal.thing}/`) : !!goal.kind && option.kind === goal.kind);
export const currentGoal = (session, story) => { const id = goalsOf(session).current; return id ? goalById(story, id) : null; };

// Picks a goal that fits the places on offer, first those not used yet. Keeps the one there is if it still fits, unless fresh is asked for.
export function setGoal(session, story, options, { fresh = false, now = Date.now() } = {}) {
  const g = goalsOf(session);
  // What a goal "needs" is read like a storylet's.
  const fits = (goal) => options.some((o) => pointsAt(goal, o)) && (goal.needs || []).every((c) => holds(c, session, story, now));
  if (!fresh && g.current) { const cur = goalById(story, g.current); if (cur && fits(cur)) return with_(session, g); }
  const used = new Set(g.log.map((x) => x.id));
  const all = storyGoals(story).filter(fits), unused = all.filter((x) => !used.has(x.id));
  const pool = unused.length ? unused : all;
  return with_(session, { ...g, current: pool.length ? pool[((session.round || 0) + g.log.length) % pool.length].id : null });
}

const close = (session, g, status, why) => with_(session, { current: null, log: [...g.log, { id: g.current, status, round: session.round, ...(why ? { why } : {}) }] });

// You reached a place.
export function resolveGoal(session, story, reached) {
  const g = goalsOf(session), cur = currentGoal(session, story);
  if (!cur) return with_(session, { ...g, current: null });
  return pointsAt(cur, reached) ? close(session, g, 'met') : close(session, g, 'dropped', 'elsewhere');
}

// The goal is dropped: the walk ended before you got there, or you went elsewhere.
export function dropGoal(session, story, why = 'ended') {
  const g = goalsOf(session);
  return currentGoal(session, story) ? close(session, g, 'dropped', why) : with_(session, { ...g, current: null });
}

// What the player reads afterwards: the goal's own "reached" or "missed", exactly as written. Not written: nothing.
export function outcomeSentence(story, entry) {
  const goal = goalById(story, entry.id);
  return (goal && (entry.status === 'met' ? goal.reached : goal.missed)) || '';
}

export function listGoals(session, story) {
  const log = goalsOf(session).log.map((x) => { const goal = goalById(story, x.id); return { id: x.id, short: goal ? goal.short : x.id, status: x.status, why: x.why || null, round: x.round, said: outcomeSentence(story, x) }; });
  const cur = currentGoal(session, story);
  return { current: cur ? { id: cur.id, line: cur.line, short: cur.short } : null, log, met: log.filter((x) => x.status === 'met').length, dropped: log.filter((x) => x.status === 'dropped').length };
}
