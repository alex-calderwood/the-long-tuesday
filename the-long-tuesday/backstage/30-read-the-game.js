// What /admin shows, worked out from the saved game and the writing. Pure: nothing here reads the phone or writes anything.
import { startSession, upgradeSave, salience, holds } from '../engine/30-play-the-session.js';
import { explainStorylet, isTrigger, sayCondition } from '../engine/85-explain-a-storylet.js';
import { parseCondition } from '../engine/05-read-a-condition.js';
import { arcStates, openersOf } from '../engine/77-open-the-arcs.js';
import { wasTold } from '../engine/44-choose-the-words.js';
import { walkOf } from '../engine/08-log-the-walk.js';
import { SPOTS, spotsOf, hungerOf, minutesSince, emptySpots, hookOf } from '../engine/78-fill-the-spots.js';

export const STATES = ['active', 'available', 'waiting', 'played'];
// Later in this list wins when a storylet has more than one mark on the map.
export const PLACE_STATUS = ['waiting', 'glimpsed', 'passed', 'played'];

function readSave(raw) {
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  const s = saved && saved.session;
  if (!s || typeof s !== 'object' || !['run', 'workout'].includes(s.mode)) return null;
  // A save from an earlier build has no time on it: the last thing that happened in it will do.
  const at = [...(s.told || []), ...(s.log || []), ...walkOf(s).events].map((x) => (x && x.at) || 0);
  const happened = Math.max((s.startedAt || 0) + Math.max(0, ...at), ...walkOf(s).path.map((p) => p.t || 0));
  const savedAt = Number(saved.savedAt) || happened;
  return { session: s, savedAt, at: Number(saved.at) || savedAt };
}

// The real game or the test walk's, whichever was saved later.
export function chooseSave(realRaw, testRaw) {
  const found = [['real', readSave(realRaw)], ['test', readSave(testRaw)]].filter(([, s]) => s).sort((a, b) => b[1].savedAt - a[1].savedAt);
  return found.length ? { which: found[0][0], ...found[0][1] } : { which: null, session: null, savedAt: 0 };
}

// An "## if" paragraph of a storylet. "You came slowly" and the like is only settled on arrival, so before then it does not hold.
function ifParagraph(c, session, story, now) {
  const parsed = parseCondition(c.when);
  const came = (session.done || []).find((d) => d.key === c.key);
  const told = (session.told || []).find((t) => t.key === c.key && t.kind === 'scene');
  return { added: !!told && !!c.text && wasTold(told.text, c.text), text: c.when, says: parsed ? sayCondition(parsed, story) : c.when, holds: holds(c.when, { ...session, cameAt: came && came.level }, story, now), trigger: isTrigger(c.when), words: c.text };
}

function places(session, arcNameOf) {
  const marks = new Map();
  const mark = (key, status, p) => {
    if (!arcNameOf.has(key) || !p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return;
    const was = marks.get(key);
    if (was && PLACE_STATUS.indexOf(status) < PLACE_STATUS.indexOf(was.status)) return;
    marks.set(key, { key, arcName: arcNameOf.get(key), status, name: p.name || '', kind: p.kind || p.place || null, lat: p.lat, lon: p.lon });
  };
  const told = new Set((session.done || []).map((d) => d.key));
  for (const w of session.ways || []) mark(w.key, told.has(w.key) ? 'played' : 'waiting', w);
  for (const p of session.places || []) mark(p.key, p.told || told.has(p.key) ? 'played' : 'glimpsed', p);
  const status = { arrived: 'played', glimpsed: 'glimpsed', passed: 'passed' };
  for (const e of walkOf(session).events) if (status[e.kind]) mark(e.key, status[e.kind], e);
  // What a place was marked as may be behind what the log knows, for one too far back to have been saved.
  for (const m of marks.values()) if (told.has(m.key)) m.status = 'played';
  return [...marks.values()];
}

// How hungry the player is (engine/78-fill-the-spots) and what each spot holds, as of the last save: with the game closed, nobody gets hungrier.
function hungerNow(session, at, nameOfKey) {
  const spots = spotsOf(session).map((s) => ({ key: s.thing, promise: s.says || nameOfKey(s.thing), name: s.name, kind: s.kind }));
  return { level: hungerOf(session, at), minutes: minutesSince(session, at), empty: emptySpots(session), of: SPOTS, spots };
}

export function viewGame(chosen, story, now = Date.now()) {
  const saved = chosen.session && upgradeSave(chosen.session, story, now);
  // upgradeSave lets go of storylets that are gone; ways and places of those are dropped below.
  const session = saved ? { ...saved, ways: chosen.session.ways || [] } : startSession(story, { mode: 'run', now });
  const states = arcStates(session, story);
  const nameOf = (id) => ({ id, name: story.stories.find((s) => s.id === id).name });
  const opens = (arc) => [...new Set(story.stories.find((s) => s.id === arc).beats.flatMap((b) => b.opens || []))];
  const arcs = states.map((a) => {
    const s = story.stories.find((x) => x.id === a.id);
    return {
      ...a, tone: s.tone || '', tags: s.tags || [], icon: s.icon || '', notes: s.notes || {}, description: s.description || '', hook: hookOf(s), begins: s.begins || 'at its place', beginsAt: s.loose ? [] : (s.beats[0] || {}).livesAt || [], loose: !!s.loose, from: s.from || { inspiration: '', by: '', readMore: [] }, file: s.file || '',
      takes: s.beats.filter((b) => b.drawnFrom).map((b) => ({ key: b.key, words: b.drawnFrom })), keys: s.beats.map((b) => b.key),
      spokes: opens(a.id).map(nameOf),
      hubs: story.stories.filter((h) => opens(h.id).includes(a.id)).map((h) => nameOf(h.id)),
    };
  });
  const storylets = story.stories.flatMap((s) => s.beats.map((b) => {
    const why = explainStorylet(session, story, b.key, now);
    return {
      key: b.key, arc: s.id, arcName: s.name, tags: b.tags || [], ownInspiration: !s.from || b.inspiration !== s.from.inspiration, icon: b.icon || s.icon || '', state: why.state, conditions: why.conditions, score: salience(session, story, b.key),
      ifs: (b.callbacks || []).map((c) => ifParagraph({ ...c, key: b.key }, session, story, now)),
      kinds: b.livesAt || [], promise: b.promise || '', glimpse: b.glimpse || '', scene: b.scene || '', more: b.more || '', talk: b.talk || [],
      inspiration: b.inspiration || '', by: b.by || '', readMore: b.readMore || '', drawnFrom: b.drawnFrom || '', file: b.file || '', opens: openersOf(story, s.id),
    };
  }));
  const arcNameOf = new Map(storylets.map((x) => [x.key, x.arcName]));
  const nameOfKey = (key) => (storylets.find((x) => x.key === key) || {}).promise || key;
  const walk = walkOf(session);
  return {
    which: chosen.which, savedAt: chosen.savedAt, phase: saved ? session.phase : null, round: saved ? session.round : 0, mode: saved ? session.mode : null,
    hunger: saved && session.mode === 'run' ? hungerNow(session, chosen.at, nameOfKey) : null,
    arcs, storylets, places: saved ? places(session, arcNameOf) : [], path: saved ? walk.path : [],
  };
}

export const filterStorylets = (list, { state = '', kind = '', tag = '' } = {}) => list.filter((x) => (!tag || (x.tags || []).includes(tag)) && (!state || x.state === state) && (!kind || x.kinds.includes(kind)));
