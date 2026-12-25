// Goals: each walk opens with one of three kinds of leg, all pre-written.
//   plain:  a line, and the goal is met if you arrive at what it points at.
//   timed:  reach a place by a time. In time: success and its own payoff. Late: the miss payoff, which still reaches the place.
//   choice: each direction states its promise in a few words, and arriving there plays exactly that promise.
// Met = arrived as promised / in time. Dropped = went elsewhere, arrived late, or ended the story on the way.
// Pure. State lives under session.goals = { current, log, timer, promises, payoff }. A session saved before goals existed has none and reads as empty.
import { holds } from './30-play-the-session.js';

export const emptyGoals = () => ({ current: null, log: [], timer: null, promises: null, payoff: null });
export const goalsOf = (session) => {
  const g = (session && session.goals) || {};
  return {
    current: typeof g.current === 'string' ? g.current : null,
    log: Array.isArray(g.log) ? g.log : [],
    timer: g.timer && typeof g.timer.start === 'number' && typeof g.timer.secs === 'number' ? g.timer : null,
    promises: g.promises && typeof g.promises === 'object' ? g.promises : null,
    payoff: typeof g.payoff === 'string' ? g.payoff : null,
  };
};
const storyGoals = (story) => (Array.isArray(story.goals) ? story.goals : []);
const goalById = (story, id) => storyGoals(story).find((g) => g.id === id) || null;
const legOf = (g) => g.leg || 'plain';
const with_ = (session, goals) => ({ ...session, goals });

// A goal points at one thing (where it waits) or at one kind of place. option: { thing, kind } as offered while walking.
// option.thing is the storylet waiting there (story/n); a goal with thing: names the story.
export const pointsAt = (goal, option) => (goal.thing ? option.thing === goal.thing || String(option.thing).startsWith(`${goal.thing}/`) : !!goal.kind && option.kind === goal.kind);
export const currentGoal = (session, story) => { const id = goalsOf(session).current; return id ? goalById(story, id) : null; };

const LEG_ORDER = ['plain', 'timed', 'choice'];
// Seconds allowed: the walk at 80% of your pace, to the next half minute, at least a minute.
export const secondsAllowed = (dist, pace) => Math.max(60, Math.ceil(dist / (Math.max(0.5, pace) * 0.8) / 30) * 30);

// Pick this walk's goal from those that fit the ways on offer, preferring ones not used yet and rotating the kind of leg.
// Keeps the leg you have if it still fits (a reload), unless fresh is asked for.
// latest: with an arrive-by time, a timed leg is set only if its clock ends by then (milliseconds).
export function setGoal(session, story, options, { fresh = false, pace = 2.2, now = Date.now(), latest = Infinity } = {}) {
  const g = goalsOf(session);
  // What a goal "needs" is read like a storylet's.
  const fits = (goal) => options.some((o) => pointsAt(goal, o)) && (goal.needs || []).every((c) => holds(c, session, story, now));
  const clockFits = !g.timer || g.timer.start + g.timer.secs * 1000 <= latest;
  if (!fresh && g.current && clockFits) { const cur = goalById(story, g.current); if (cur && fits(cur)) return with_(session, { ...g, payoff: null }); }
  const base = { ...g, current: null, timer: null, promises: null, payoff: null };
  const used = new Set(g.log.map((x) => x.id));
  const spin = (session.round || 0) + g.log.length;
  const pools = {};
  for (const leg of LEG_ORDER) {
    const all = storyGoals(story).filter((x) => legOf(x) === leg && fits(x));
    const unused = all.filter((x) => !used.has(x.id));
    pools[leg] = unused.length ? unused : all;
  }
  // a choice leg needs two directions that each have a promise
  const choiceFor = (pool) => {
    const taken = new Set(); const chosen = [];
    for (let i = 0; i < pool.length; i++) {
      const p = pool[(spin + i) % pool.length];
      const o = options.find((x) => pointsAt(p, x) && !taken.has(x.thing));
      if (o) { taken.add(o.thing); chosen.push({ p, o }); }
    }
    return chosen;
  };
  for (let i = 0; i < LEG_ORDER.length; i++) {
    const leg = LEG_ORDER[(spin + i) % LEG_ORDER.length];
    const pool = pools[leg];
    if (!pool.length) continue;
    if (leg === 'choice') {
      const chosen = choiceFor(pool);
      if (chosen.length < 2) continue;
      return with_(session, { ...base, current: chosen[0].p.id, promises: Object.fromEntries(chosen.map(({ p, o }) => [o.thing, p.id])) });
    }
    const pick = pool[spin % pool.length];
    if (leg === 'timed') {
      const o = options.find((x) => pointsAt(pick, x));
      const secs = secondsAllowed(o.dist || 300, pace);
      if (now + secs * 1000 > latest) continue;
      return with_(session, { ...base, current: pick.id, timer: { start: now, secs } });
    }
    return with_(session, { ...base, current: pick.id });
  }
  return with_(session, base);
}

const log_ = (g, id, status, round, why) => [...g.log, { id, status, round, ...(why ? { why } : {}) }];

// You reached a place. Returns the session, with the payoff for that arrival (if any) in session.goals.payoff.
export function resolveGoal(session, story, reached, { now = Date.now() } = {}) {
  const g = goalsOf(session);
  const cur = g.current && goalById(story, g.current);
  const done = { current: null, timer: null, promises: null };
  if (!cur) return with_(session, { ...g, ...done });
  const round = session.round;
  if (g.promises) {
    const pid = g.promises[reached.thing];
    const p = pid && goalById(story, pid);
    if (p) return with_(session, { ...g, ...done, log: log_(g, p.id, 'met', round), payoff: p.payoff || null });
    return with_(session, { ...g, ...done, log: log_(g, cur.id, 'dropped', round, 'elsewhere'), payoff: null });
  }
  if (!pointsAt(cur, reached)) return with_(session, { ...g, ...done, log: log_(g, cur.id, 'dropped', round, 'elsewhere'), payoff: null });
  if (g.timer && now - g.timer.start > g.timer.secs * 1000) return with_(session, { ...g, ...done, log: log_(g, cur.id, 'dropped', round, 'late'), payoff: cur.miss || null });
  return with_(session, { ...g, ...done, log: log_(g, cur.id, 'met', round), payoff: legOf(cur) === 'timed' ? cur.success || null : null });
}

// The walk ended without arriving (you ended the story): the goal you had is dropped.
export function dropGoal(session, story) {
  const g = goalsOf(session);
  const cur = g.current && goalById(story, g.current);
  const done = { current: null, timer: null, promises: null, payoff: null };
  if (!cur) return with_(session, { ...g, ...done });
  return with_(session, { ...g, ...done, log: log_(g, cur.id, 'dropped', session.round, 'ended') });
}

export const secondsLeft = (session, now = Date.now()) => { const t = goalsOf(session).timer; return t ? Math.ceil(t.secs - (now - t.start) / 1000) : null; };

// What the player reads afterwards: the goal's own "reached", "missed" or "late", exactly as written. Not written: nothing.
export function outcomeSentence(story, entry) {
  const goal = goalById(story, entry.id);
  if (!goal) return '';
  return (entry.status === 'met' ? goal.reached : entry.why === 'late' ? goal.late : goal.missed) || '';
}

export function listGoals(session, story) {
  const g = goalsOf(session);
  const log = g.log.map((x) => { const goal = goalById(story, x.id); return { id: x.id, short: goal ? goal.short : x.id, status: x.status, why: x.why || null, round: x.round, said: outcomeSentence(story, x) }; });
  const cur = g.current && goalById(story, g.current);
  const promises = {};
  if (g.promises) for (const [thing, pid] of Object.entries(g.promises)) { const p = goalById(story, pid); if (p && p.promise) promises[thing] = p.promise; }
  return { current: cur ? { id: cur.id, line: cur.line, short: cur.short, leg: legOf(cur) } : null, promises, timed: !!g.timer, log, met: log.filter((x) => x.status === 'met').length, dropped: log.filter((x) => x.status === 'dropped').length, payoff: g.payoff };
}
