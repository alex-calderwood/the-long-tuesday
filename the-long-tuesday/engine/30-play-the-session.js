// The session: an opening, then rounds. Each round offers the next storylet of up to three arcs; you walk (or lift) to one and its
// scene is told. An arc closes
// at its last storylet, and a storylet can open other arcs (77-open-the-arcs). Only arriving moves an arc on, teaches a name, or hands over a thing. People carry over from story to story. Every function returns a new state; nothing
// is changed in place. Every word comes from story: the sentences as written, and the $words in them from its word sets (44-choose-the-words).
import { loadWaiting } from './79-keep-places-waiting.js';
import { LEVELS } from '../check/20-find-the-gaps.js';
import { pickEnding } from './50-pick-the-ending.js';
import { pickWords, fillIn, sayNow } from './44-choose-the-words.js';

export const MAX_PLAYERS = 4;
export const OFFER_SIZE = 3;
// The weights of "salience", below. Named so /admin can say them.
export const SALIENCE = { need: 3, noticed: 4, underWay: 5, opened: 4, sameFace: 2 };

export const lowerLevel = (a, b) => LEVELS[Math.max(LEVELS.indexOf(a), LEVELS.indexOf(b))];

const allBeats = (story) => story.stories.flatMap((s) => s.beats.map((b) => ({ ...b, story: s.id, storyName: s.name, of: s.beats.length })));
export const beatOf = (story, key) => {
  const b = allBeats(story).find((x) => x.key === key);
  if (!b) throw new Error(`no beat "${key}"`);
  return b;
};
export const storyOf = (story, key) => story.stories.find((s) => s.beats.some((b) => b.key === key));

// ---- conditions: what a storylet "needs", and what an "## if" paragraph waits for ----
// The forms a writer can use, in words. Anything else that is one word is a flag set by some storylet's "sets".
export { CONDITION_FORMS, parseCondition } from './05-read-a-condition.js';
import { parseCondition } from './05-read-a-condition.js';
import { sift } from './06-sift-the-log.js';
import { isOpen, hasToBeOpened } from './77-open-the-arcs.js';
import { pickOpening, openingText, nameTheDestination, goalOfTheWalk } from './76-pick-the-opening.js';
import { walkOf, emptyWalk } from './08-log-the-walk.js';
const countsDone = (state, storyId) => (state.done || []).filter((d) => d.story === storyId).length;
export function holds(text, state, story, now = Date.now()) {
  const c = typeof text === 'string' ? parseCondition(text) : text;
  if (!c) return false;
  const done = state.done || [];
  switch (c.type) {
    case 'not': return !holds(c.inner, state, story, now);
    case 'played': return done.some((d) => d.key === c.key);
    case 'at': return done.some((d) => d.key === c.key && d.level === c.level);
    case 'closed': { const s = story.stories.find((x) => x.id === c.story); return !!s && !s.loose && countsDone(state, s.id) >= s.beats.length; }
    case 'met': return (state.log || []).some((e) => (e.with || []).includes(c.person));
    case 'visited': return (state.log || []).some((e) => e.place === c.kind);
    case 'round': return (state.round || 0) >= c.n;
    case 'minutes': return (now - (state.startedAt ?? now)) / 60000 >= c.n;
    case 'goals': return ((state.goals && Array.isArray(state.goals.log)) ? state.goals.log : []).filter((g) => g.status === c.status).length >= c.n;
    case 'noticed': return sift(state).includes(c.pattern);
    case 'named': return (state.named || []).includes(c.person);
    case 'carrying': return (state.carrying || []).includes(c.thing);
    case 'opening': return !!state.opener && state.opener === c.opening;
    case 'opened': return isOpen(state, story, c.story);
    case 'passed': return walkOf(state).events.some((e) => e.kind === 'passed' && e.place === c.kind);
    case 'level': return state.cameAt === c.level; // set only while a storylet's "## if" paragraphs are chosen
    case 'flag': return (state.flags || []).includes(c.flag);
    default: return false;
  }
}

// Lifting: each beat has its own move, the same one every time, taken in turn from 40-choose-moves.
export const moveFor = (story, key) => {
  const i = allBeats(story).findIndex((b) => b.key === key);
  return story.exercises[(i < 0 ? 0 : i) % story.exercises.length];
};

// What is told on arrival: the scene, plus each "## if" paragraph whose condition holds. level: how you came to it.
export function beatText(story, beat, level, state, now = Date.now()) {
  const st = state instanceof Set ? { done: [...state].map((key) => ({ key })) } : state;
  const extra = (beat.callbacks || []).filter((c) => holds(c.when, { ...st, cameAt: level }, story, now)).map((c) => c.text);
  return [beat.scene, ...extra].join('\n\n');
}

function need(state, phases, what) {
  if (!phases.includes(state.phase)) throw new Error(`cannot ${what} while ${state.phase}`);
}

function addNamedPlayer(state, name) {
  if (state.players.length >= MAX_PLAYERS) throw new Error(`at most ${MAX_PLAYERS} players`);
  const n = state.nextPlayer;
  const clean = String(name || '').trim() || `Player ${n}`;
  return { ...state, nextPlayer: n + 1, players: [...state.players, { id: `p${n}`, name: clean }] };
}

export function addPlayer(state, name) {
  need(state, ['opening', 'choose', 'effort', 'found'], 'add a player');
  return addNamedPlayer(state, name);
}

export function startSession(story, { mode, players = [], dest = null, now = Date.now(), opening = pickOpening(story, { dest, startedAt: now }) }) {
  if (!['run', 'workout'].includes(mode)) throw new Error(`unknown mode "${mode}"`);
  let s = { mode, phase: 'opening', round: 0, players: [], nextPlayer: 1, done: [], offer: [], current: null, last: null, ending: null, flags: [], log: [], named: [], carrying: [], told: [], places: [], walk: emptyWalk(), startedAt: now };
  s.opener = opening ? opening.id : null;
  s.opening = nameTheDestination(sayNow(s, story, 'opening', openingText(opening, dest), now), dest);
  for (const name of players) s = addNamedPlayer(s, name);
  return s;
}

const doneKeys = (state) => new Set(state.done.map((d) => d.key));
const countIn = (state, storyId) => state.done.filter((d) => d.story === storyId).length;

// The storylets you could play now: the next beat of each small story, and every loose storylet not yet played,
// once what it waits "after" is done and everything it "needs" holds.
export function available(state, story, now = Date.now()) {
  const gone = state.gone || []; // arcs and storylets the player walked past (78-pick-a-sighting)
  const done = doneKeys(state);
  const fits = (b) => (b.after || []).every((k) => done.has(k)) && (b.takes || []).every((t) => (state.carrying || []).includes(t)) && (b.needs || []).every((c) => holds(c, state, story, now));
  const out = [];
  for (const s of story.stories) {
    if (!isOpen(state, story, s.id) || gone.includes(s.id)) continue;
    if (s.loose) { for (const b of s.beats) if (!done.has(b.key) && !gone.includes(b.key) && fits(b)) out.push(b.key); continue; }
    const b = s.beats[countIn(state, s.id)];
    if (b && fits(b)) out.push(b.key);
  }
  return out;
}

const NOTICED = /^noticed\s/;
const waitsOnNoticed = (story, key) => (beatOf(story, key).needs || []).some((c) => NOTICED.test(c.trim()));

// Salience: how well a storylet fits this moment. Each condition it waits on and that holds counts 3,
// one waiting on something the log noticed counts 4 more, the start of an arc that a storylet or the opening has opened counts 4, a story already under way counts 5 and how far along it is;
// a person (not the cat) who was in the last beat counts 2 against, so the same face does not turn up twice running.
export function salience(state, story, key) {
  const b = beatOf(story, key);
  const s = storyOf(story, key);
  const needs = b.needs || [];
  let score = SALIENCE.need * needs.length + SALIENCE.noticed * needs.filter((c) => NOTICED.test(c.trim())).length;
  if (!s.loose && countIn(state, s.id) > 0) score += SALIENCE.underWay + countIn(state, s.id);
  if (countIn(state, s.id) === 0 && hasToBeOpened(story, s.id)) score += SALIENCE.opened;
  const last = (state.log || []).at(-1);
  if (last && (b.with || []).some((w) => w !== 'cat' && (last.with || []).includes(w)) && !(!s.loose && countIn(state, s.id) > 0)) score -= SALIENCE.sameFace;
  return score;
}

// Up to three: the story furthest along, then the rest by salience, keeping one new story on offer. Ties keep file order for loose storylets,
// and new stories rotate each round so a fresh one is always on offer when nothing else fits.
// size: how many; a run looks at them all (78-pick-a-sighting).
export function offerFor(state, story, now = Date.now(), { size = OFFER_SIZE } = {}) {
  const all = available(state, story, now);
  // Being noticed is only funny now and then: straight after a storylet that waited on something noticed, the others like it wait a round.
  const last = (state.log || []).at(-1);
  const others = last && waitsOnNoticed(story, last.key) ? all.filter((k) => !waitsOnNoticed(story, k)) : all;
  const avail = others.length >= OFFER_SIZE ? others : all;
  const started = avail.filter((k) => !storyOf(story, k).loose && countIn(state, storyOf(story, k).id) > 0)
    .sort((a, b) => countIn(state, storyOf(story, b).id) - countIn(state, storyOf(story, a).id));
  const fresh = avail.filter((k) => !storyOf(story, k).loose && !started.includes(k));
  const spin = fresh.length ? ((state.round - 1) * 2) % fresh.length : 0;
  const rotated = [...fresh.slice(spin), ...fresh.slice(0, spin)];
  const loose = avail.filter((k) => storyOf(story, k).loose);
  const rank = (k) => (rotated.includes(k) ? rotated.indexOf(k) / 100 : 0);
  const rest = [...started.slice(1), ...loose, ...rotated]
    .map((k, i) => ({ k, s: salience(state, story, k), i: rank(k) || i / 1000 }))
    .sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.k);
  const offer = [...started.slice(0, 1), ...rest].slice(0, size);
  // Always leave a way into a new story, so a walk never runs only on what already happened.
  if (rotated.length && !offer.some((k) => rotated.includes(k)) && offer.length === size) offer[size - 1] = rest.find((k) => rotated.includes(k));
  return offer;
}

export function begin(state, story) {
  need(state, ['opening'], 'begin');
  const s = { ...state, round: 1, phase: 'choose' };
  return { ...s, offer: offerFor(s, story) };
}

// Walking decides what is on offer: the beats waiting at the places the player was shown.
export function setOffer(state, story, keys) {
  need(state, ['choose'], 'set the offer');
  const avail = available(state, story);
  for (const k of keys) if (!avail.includes(k)) throw new Error(`"${k}" is not next in its story`);
  return { ...state, offer: [...keys] };
}

// How a choice may be made. 'place': the player went to the place where the beat waits. 'turn': the player turned toward it.
// 'rank': there is nothing to walk to (lifting), so the engine puts forward the beat it ranks first. Never a button.
export const CHOICE_WAYS = ['place', 'turn', 'rank'];

export function chooseLead(state, key, via) {
  if (!CHOICE_WAYS.includes(via)) throw new Error('A choice is made only by going to a place or by turning, never by a button.');
  need(state, ['choose'], 'choose');
  if (!state.offer.includes(key)) throw new Error(`"${key}" is not on offer this round`);
  return { ...state, phase: 'effort', current: key };
}

export function chooseAgain(state) {
  need(state, ['effort'], 'choose again');
  return { ...state, phase: 'choose', current: null };
}

// A game saved in the middle of a choice already made (a stretch in the old practice mode, a set) goes back to choosing.
export const carryOn = (session) => (session && session.phase === 'effort' ? chooseAgain(session) : session);

// place: the kind of real place the player reached (walking); otherwise the first kind the storylet lives at.
// where: that place's own name.
export function finishEffort(state, story, level, { place, where = '', now = Date.now() } = {}) {
  need(state, ['effort'], 'finish the effort');
  if (!LEVELS.includes(level)) throw new Error(`"${level}" is not a level`);
  const b = beatOf(story, state.current);
  const written = beatText(story, b, level, state, now), words = pickWords(state, story, b.story, [written], now);
  const text = fillIn(written, words);
  const loose = !!storyOf(story, b.key).loose;
  const sets = [...(b.sets || [])];
  const flags = [...(state.flags || [])];
  for (const f of sets) if (!flags.includes(f)) flags.push(f);
  const event = { round: state.round, at: now - (state.startedAt ?? now), kind: 'beat', key: b.key, level, place: place || (b.livesAt || [])[0] || null, with: [...(b.with || [])], sets };
  const told = { at: event.at, kind: 'scene', key: b.key, place: place || null, where, with: [...(b.with || [])], text, words };
  return {
    ...state,
    ...learn(state, b),
    told: [...(state.told || []), told],
    phase: 'found',
    current: null,
    offer: [],
    flags,
    log: [...(state.log || []), event],
    done: [...state.done, { key: b.key, story: b.story, n: b.n, level, round: state.round }],
    last: { kind: 'beat', key: b.key, story: b.story, storyName: b.storyName, n: b.n, of: b.of, closes: !loose && b.n === b.of, loose, with: [...(b.with || [])], level, text },
  };
}

// What arriving at a storylet leaves you with: names learned, things handed over or taken.
function learn(state, b) {
  const had = (state.carrying || []).filter((t) => !(b.takes || []).includes(t));
  return { named: [...new Set([...(state.named || []), ...(b.names || [])])], carrying: [...new Set([...had, ...(b.gives || [])])] };
}
// The same for everything already done, in order: for a game saved before these were kept.
function learnFrom(log, story, state) {
  let s = { named: [], carrying: [], told: [], done: [] };
  for (const e of log) {
    const b = beatOf(story, e.key);
    const text = sayNow(state, story, b.story, beatText(story, b, e.level, s));
    s = { ...s, ...learn(s, b), done: [...s.done, { key: e.key, level: e.level }], told: [...s.told, { at: e.at || 0, kind: 'scene', key: e.key, place: e.place || null, where: '', with: [...(e.with || [])], text }] };
  }
  return s;
}

// A saved game from any earlier build carries on: new keys get safe defaults, storylets that no longer exist are let go,
// and a save from the pairs game (46706d5) keeps its mode, players and round and picks up with a fresh choice.
export function upgradeSave(saved, story, now = Date.now()) {
  if (!saved || typeof saved !== 'object' || !['run', 'workout'].includes(saved.mode)) return null;
  const known = new Map(allBeats(story).map((b) => [b.key, b]));
  // Earlier builds also told short fragments under each scene and kept their state in "arcs"; both are let go.
  const { arcs: _arcs, ...rest } = saved;
  const base = { ...(saved.goals && typeof saved.goals === 'object' ? { goals: saved.goals } : {}), mode: saved.mode, players: Array.isArray(saved.players) ? saved.players : [], nextPlayer: saved.nextPlayer || 1, round: Math.max(1, saved.round || 1), ending: null };
  let s;
  if (Array.isArray(saved.done)) {
    const done = saved.done.filter((d) => d && known.has(d.key));
    const log = Array.isArray(saved.log) ? saved.log.filter((e) => known.has(e.key)) : done.map((d) => { const b = known.get(d.key); return { round: d.round, at: 0, kind: 'beat', key: d.key, level: d.level, place: (b.livesAt || [])[0] || null, with: [...(b.with || [])], sets: [...(b.sets || [])] }; });
    s = { ...rest, ...base, done, log, flags: Array.isArray(saved.flags) ? saved.flags : [...new Set(log.flatMap((e) => e.sets || []))], startedAt: typeof saved.startedAt === 'number' ? saved.startedAt : now };
    const learned = learnFrom(log, story, { mode: saved.mode, startedAt: saved.startedAt });
    for (const k of ['named', 'carrying', 'told']) s[k] = Array.isArray(saved[k]) ? saved[k] : learned[k];
    s.told = s.told.filter((t) => t && t.kind !== 'fragment' && known.has(t.key));
    s.places = (Array.isArray(saved.places) ? saved.places : []).filter((p) => p && known.has(p.key));
    // Saves from before sightings had up to three places waiting at once. They are let go, and the next thing is seen a short way on.
    for (const k of ['spots', 'seenAt', 'hooks']) delete s[k];
    if (!s.sighting || !['left', 'right'].includes(s.sighting.side) || !(s.sighting.turn || s.sighting.chosen) || !known.has(s.sighting.thing) || done.some((d) => d.key === s.sighting.thing)) s.sighting = null;
    s.walk = walkOf(saved);
    if (saved.waiting) s.waiting = loadWaiting(saved.waiting, known, done);
    if (saved.phase === 'opening' && !done.length) return { ...s, round: 0, phase: 'opening', offer: [], current: null, last: null };
    if (saved.phase === 'ended') { const { settled: _s, ...ending } = saved.ending || {}; return { ...s, round: saved.round, phase: 'ended', last: null, ending }; }
    const lastOk = saved.last && known.has(saved.last.key);
    if (saved.phase === 'found' && lastOk) { const { fragment: _f, ...last } = saved.last; return { ...s, last, current: null, offer: [] }; }
    if (saved.phase === 'effort' && known.has(saved.current) && (saved.offer || []).includes(saved.current)) return { ...s, offer: saved.offer.filter((k) => known.has(k)) };
  } else {
    if (saved.phase === 'ended') return null;
    s = { ...base, done: [], flags: [], log: [], named: [], carrying: [], told: [], places: [], walk: emptyWalk(), startedAt: now, last: null };
    if (saved.phase === 'opening') return { ...s, round: 0, phase: 'opening', offer: [], current: null };
  }
  const c = { ...s, phase: 'choose', current: null, last: null };
  const avail = available(c, story, now);
  const kept = Array.isArray(saved.offer) && Array.isArray(saved.done) ? saved.offer.filter((k) => avail.includes(k)) : [];
  return { ...c, offer: kept.length ? kept : offerFor(c, story, now) };
}

export const closedStories = (state, story) => story.stories.filter((s) => !s.loose && countIn(state, s.id) >= s.beats.length).map((s) => s.id);
export const nothingLeft = (state, story) => available(state, story).length === 0;

export function nextRound(state, story) {
  need(state, ['found'], 'start the next round');
  if (nothingLeft(state, story)) throw new Error('nothing left to play');
  const s = { ...state, round: state.round + 1, phase: 'choose', last: null };
  return { ...s, offer: offerFor(s, story) };
}

export function finishStory(state, story) {
  if (state.phase === 'ended') throw new Error('the story has already ended');
  // A walk that ended before the player did what they set out for says first what became of it.
  const left = goalOfTheWalk(state, story), before = left && left.unfinished ? sayNow(state, story, 'ending', left.unfinished) : '';
  const withWords = (e) => (e ? { ...e, text: sayNow(state, story, 'ending', e.text), ...(before ? { before } : {}) } : e);
  return { ...state, phase: 'ended', current: null, offer: [], ending: withWords(pickEnding(state, story)) };
}
