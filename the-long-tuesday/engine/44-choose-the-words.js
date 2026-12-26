// The words that change from walk to walk. A storylet can say $color, and the game puts in a word of that set (story/05-share-the-words).
// A set either picks a word, the same one for a whole arc in one walk, or follows what is true now: how fast the player is moving, what
// time it is. RiTa (language/rita.js) makes the choice and the forms, such as $fruit.art() for "a peach" or "an apple". What was said is
// kept with the text that was told, so nothing changes afterwards. Pure, once RiTa has been handed over.
import { walkOf } from './08-log-the-walk.js';
import { distanceMeters } from '../navigation/10-measure-the-ground.js';

let RiTa = null;
export const useRita = (rita) => { RiTa = rita; };

export const FORMS = ['art', 'cap', 'pluralize']; // with "a" or "an"; with a capital; more than one
const USE = () => /\$([a-z][a-z0-9_]*)((?:\.[a-z]+\(\))*)/g;
export const usesIn = (text) => [...String(text || '').matchAll(USE())].map((m) => ({ name: m[1], forms: [...m[2].matchAll(/\.([a-z]+)\(\)/g)].map((f) => f[1]) }));

// "movement := [standing | walking] follows pace", one to a line. Everything else in the file is for the reader.
export const readWords = (text) => [...String(text || '').matchAll(/^([A-Za-z$][^\n]*?)\s*:=\s*\[([^\]\n]*)\](?:\s*follows\s+(\S+))?\s*$/gm)].map((m) => ({ name: m[1].trim(), words: m[2].split('|').map((w) => w.trim()).filter(Boolean), follows: m[3] || '' }));

// ---- what a set can follow ----
const SPEEDS = [0.5, 2, 2.9]; // meters a second: slower than the first is not moving, then walking, jogging, and running
const HOURS = [5, 12, 17, 21];
const STALE_MS = 40000; // a path point comes every 25 m, so none for this long is standing about
export function speedNow(session, now) {
  const [a, b] = walkOf(session).path.slice(-2);
  if (session.mode !== 'run') return 0;
  if (!b) return 1.4; // just off
  return now - b.t > STALE_MS || b.t <= a.t ? 0 : distanceMeters(a, b) / ((b.t - a.t) / 1000);
}
export const FOLLOWS = {
  pace: { of: 4, now: (session, now) => SPEEDS.filter((s) => speedNow(session, now) >= s).length },
  hour: { of: 4, now: (session, now) => (HOURS.filter((h) => new Date(now).getHours() >= h).length + 3) % 4 },
};

const seedOf = (session, arc, name) => { let h = Math.floor((session.startedAt || 0) % 2147483647); for (const c of `${arc}/${name}`) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h % 1000003; };
// The word each set in these texts has now, for this arc.
export function pickWords(session, story, arc, texts, now = Date.now()) {
  const picks = {};
  for (const { name } of texts.flatMap(usesIn)) {
    const set = (story.words || []).find((w) => w.name === name);
    if (!set || name in picks) continue;
    if (FOLLOWS[set.follows]) { picks[name] = set.words[FOLLOWS[set.follows].now(session, now)]; continue; }
    RiTa.randomSeed(seedOf(session, arc, name));
    picks[name] = RiTa.evaluate(`[${set.words.join(' | ')}]`);
  }
  return picks;
}
// Only the $words go through RiTa, so a price or a bracket in the writing is left alone.
export const fillIn = (text, picks) => String(text || '').replace(USE(), (all, name) => (name in picks ? RiTa.evaluate(all, picks) : all));
export const sayNow = (session, story, arc, text, now) => fillIn(text, pickWords(session, story, arc, [text], now));
// Whether a told text holds this one, whatever words were put in.
export const wasTold = (told, text) => new RegExp(String(text).split(/\$[a-z][a-z0-9_]*(?:\.[a-z]+\(\))*/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?')).test(String(told));
