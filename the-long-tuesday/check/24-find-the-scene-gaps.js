// Part of the check: every storylet's parts and inspiration, the arcs they open, the things they hand over, and names used
// before the player can have learned them. findTheGaps calls this with the helpers it already has. Pure.
import { parseCondition } from '../engine/05-read-a-condition.js';
import { BEGINS } from '../engine/78-pick-a-sighting.js';
import { mentions, properName } from '../engine/09-know-the-names.js';

export const GLIMPSE_WORDS = 40;
export const SCENE_WORDS = [40, 110];
export const MIN_SCENES = 2;
// A title is read by somebody who knows nothing yet. These openings point at something as if it had already been introduced.
export function unclearTitle(title) {
  const t = String(title || '').trim();
  const first = /^(that|those|this|these|he|she|they|his|her|hers|their)\b/i.exec(t);
  if (first) return `starts with "${first[1]}", which the player cannot place yet`;
  if (/^the\b/i.test(t)) return 'starts with "The", as if the player already knew it';
  const that = /\b(?:under|in|on|of|at|by|to|from|with|into|behind|near|for|outside|inside) (that|those|this|these)\b/i.exec(t);
  if (that) return `says "${that[0]}", which the player cannot place yet`;
  const inside = /\b(looking for|trying to|(?:want|hope|need)(?:s|ing)? to|about to|secretly|on (?:his|her|its|their) way to|too \w+ to|who (?:is|are) lost)\b/i.exec(t);
  if (inside) return `says "${inside[0]}", which nobody could see or hear from the street`;
  const last = /\b(too|again)[.!?]?$/i.exec(t);
  return last ? `ends with "${last[1]}", as if the player had seen it before` : null;
}
const blank = (s) => typeof s !== 'string' || s.trim() === '';
export const countWords = (s) => String(s || '').split(/\s+/).filter(Boolean).length;
// What is missing from the four lines that say what a storylet or an ending is drawn from.
export function inspirationProblems(x) {
  const out = [['inspiration', 'inspiration'], ['by', 'by'], ['drawnFrom', 'drawn_from']].filter(([key]) => blank(x[key])).map(([, label]) => `no "${label}"`);
  if (blank(x.readMore)) out.push('no "read_more"');
  else if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(x.readMore.trim())) out.push(`"read_more" must be a whole https address, not "${x.readMore}"`);
  return out;
}
const all = (stories) => stories.flatMap((s) => (s.beats || []).map((b) => ({ s, b })));

// The storylets a player must have been told before `key` can come up: the ones before it in its arc, what it waits for, the storylet that
// opened the arc. Where any of several would do (two storylets open the same arc), only what all of them share is certain.
export function certainBefore(stories, openings = []) {
  const atTheStart = (id) => openings.some((o) => (o.opens || []).includes(id)); // then nothing is certain to have come first
  const beats = new Map(all(stories).map((x) => [x.b.key, x]));
  const memo = new Map();
  const withIt = (key, seen) => new Set([key, ...before(key, seen)]);
  const shared = (keys, seen) => { const sets = keys.filter((k) => beats.has(k)).map((k) => withIt(k, seen)); return sets.length ? sets.reduce((a, b) => new Set([...a].filter((k) => b.has(k)))) : new Set(); };
  const openers = (id) => all(stories).filter(({ b }) => (b.opens || []).includes(id)).map(({ b }) => b.key);
  function fromCondition(text, seen) {
    const c = parseCondition(text);
    if (!c) return new Set();
    if (c.type === 'played' || c.type === 'at') return shared([c.key], seen);
    if (c.type === 'closed') { const s = stories.find((x) => x.id === c.story); return new Set((s ? s.beats : []).flatMap((b) => [...withIt(b.key, seen)])); }
    if (c.type === 'opened') return atTheStart(c.story) ? new Set() : shared(openers(c.story), seen);
    if (c.type === 'carrying') return shared(all(stories).filter(({ b }) => (b.gives || []).includes(c.thing)).map(({ b }) => b.key), seen);
    return new Set();
  }
  function before(key, seen = new Set()) {
    if (memo.has(key)) return memo.get(key);
    if (seen.has(key) || !beats.has(key)) return new Set();
    const on = new Set([...seen, key]);
    const { s, b } = beats.get(key);
    const out = new Set();
    const add = (set) => { for (const k of set) out.add(k); };
    if (!s.loose) for (const p of s.beats) { if (p.key === key) break; add(withIt(p.key, on)); }
    if (!atTheStart(s.id)) add(shared(openers(s.id), on));
    for (const k of b.after || []) add(shared([k], on));
    for (const t of b.takes || []) add(fromCondition(`carrying ${t}`, on));
    for (const n of b.needs || []) add(fromCondition(n, on));
    if (!seen.size) memo.set(key, out);
    return out;
  }
  return { before: (key) => before(key), given: (text) => fromCondition(text, new Set()) };
}

// Everything that can be reached at all: play whatever can be played until nothing new comes up. Conditions about how the walk goes
// (places, minutes, goals) are taken to be possible; the ones only a storylet can bring about have to be brought about by one.
export function reachable(stories, openings = []) {
  const atTheStart = (id) => openings.some((o) => (o.opens || []).includes(id));
  const done = new Set();
  const list = all(stories);
  const did = (test) => list.some(({ b }) => done.has(b.key) && test(b));
  const openers = (id) => list.filter(({ b }) => (b.opens || []).includes(id));
  const open = (id) => atTheStart(id) || !openers(id).length || openers(id).some(({ b }) => done.has(b.key));
  const possible = (text) => {
    const c = parseCondition(text);
    switch (c && c.type) {
      case 'played': case 'at': return done.has(c.key);
      case 'closed': { const s = stories.find((x) => x.id === c.story); return !!s && s.beats.every((b) => done.has(b.key)); }
      case 'opened': return open(c.story);
      case 'met': return did((b) => (b.with || []).includes(c.person));
      case 'named': return did((b) => (b.names || []).includes(c.person));
      case 'carrying': return did((b) => (b.gives || []).includes(c.thing));
      default: return true; // a condition that cannot be read is reported on its own
    }
  };
  for (let moved = true; moved;) {
    moved = false;
    for (const s of stories) {
      if (!open(s.id)) continue;
      for (const b of s.beats || []) {
        if (done.has(b.key)) continue;
        if ((b.after || []).every((k) => done.has(k)) && (b.needs || []).every(possible) && (b.takes || []).every((t) => possible(`carrying ${t}`))) { done.add(b.key); moved = true; } else if (!s.loose) break; // the rest of the arc waits for this one
      }
    }
  }
  return done;
}

export function findSceneGaps(story, { gap, noDash, iconProblem }) {
  const stories = story.stories || [];
  const people = story.people || [];
  const things = story.things || [];
  const scenes = all(stories);
  const personBy = new Map(people.map((p) => [p.id, p]));
  const thingIds = new Set();

  for (const t of things) {
    if (blank(t.id)) { gap(t.file, 'a thing has no id'); continue; }
    if (thingIds.has(t.id)) gap(t.file, `thing ${t.id}: id used twice`);
    thingIds.add(t.id);
    if (blank(t.name)) gap(t.file, `thing ${t.id}: no name`);
    if (blank(t.text)) gap(t.file, `thing ${t.id}: no description (a line under the front matter)`);
    const ip = iconProblem(t.icon);
    if (ip) gap(t.file, `thing ${t.id}: ${ip === 'none' ? `no icon, draw it as ${String(t.file).replace(/\.md$/, '.svg')}` : `icon ${ip}`}`);
    noDash(t.file, `thing ${t.id}`, [t.name, t.text]);
  }

  const certain = certainBefore(stories, story.openings);
  const beatBy = new Map(all(stories).map(({ b }) => [b.key, b]));
  const namesIn = (keys) => new Set([...keys].flatMap((k) => (beatBy.get(k) || {}).names || []));
  const named = (texts) => texts.map((t) => parseCondition(t)).filter((c) => c && c.type === 'named').map((c) => c.person);

  for (const s of stories.filter((x) => (x.beats || []).length)) {
    const notes = s.notes || {};
    if (blank(s.tone)) gap(s.file, `arc ${s.id}: no "tone" in its story.md`);
    if (blank(s.description)) gap(s.file, `arc ${s.id}: no "## description" in its story.md, a few plain sentences on what happens`);
    if (s.begins !== undefined && !BEGINS.includes(s.begins)) gap(s.file, `arc ${s.id}: "begins: ${s.begins}" is not one of: ${BEGINS.join(', ')}`);
    if (s.begins === 'anywhere' && s.loose) gap(s.file, `arc ${s.id}: a loose arc has no beginning, so it cannot say where it begins`);
    if (!blank(s.hook)) { const wrong = unclearTitle(s.hook); if (wrong) gap(s.file, `arc ${s.id}: the hook ${wrong}`); }
    if (blank(notes.why)) gap(s.file, `arc ${s.id}: no "## why it is here" in its story.md`);
    if (blank(notes.feel)) gap(s.file, `arc ${s.id}: no "## what the player should feel" in its story.md`);
    if (!(notes.goals || []).length) gap(s.file, `arc ${s.id}: no "## goals for the writing" in its story.md`);
  }

  for (const { b } of scenes) {
    const w = b.file, k = `storylet ${b.key}`;
    for (const part of ['promise', 'glimpse', 'scene', 'recap']) if (blank(b[part])) gap(w, `${k}: no "${part}"`);
    for (const p of inspirationProblems(b)) gap(w, `${k}: ${p}`);
    if (countWords(b.glimpse) > GLIMPSE_WORDS) gap(w, `${k}: the glimpse is ${countWords(b.glimpse)} words, at most ${GLIMPSE_WORDS}`);
    const n = countWords(b.scene);
    if (n && (n < SCENE_WORDS[0] || n > SCENE_WORDS[1])) gap(w, `${k}: the scene is ${n} words, it must be ${SCENE_WORDS[0]} to ${SCENE_WORDS[1]}`);
    noDash(w, k, [b.promise, b.glimpse, b.scene, b.more, b.recap, ...(b.callbacks || []).map((c) => c.text)]);

    for (const t of b.talk || []) {
      const says = `"${t.words.slice(0, 40)}"`;
      if (!t.by) gap(w, `${k}: nobody is marked as speaking ${says} (put the speaker before it: [teo] or [a customer])`);
      else if (!/\s/.test(t.by) && !personBy.has(t.by)) gap(w, `${k}: "${t.by}" is nobody in 20-meet-the-people (they are marked as speaking ${says}; for somebody with no file, use plain words)`);
    }
    for (const t of [b.glimpse, b.scene, b.more, ...(b.callbacks || []).map((c) => c.text)]) for (const m of String(t || '').match(/\[[^\]]*\]?/g) || []) gap(w, `${k}: the mark ${m} must stand right before a quotation`);

    for (const id of b.opens || []) if (!stories.some((x) => x.id === id)) gap(w, `${k}: "opens: ${id}" is not an arc`);
    for (const t of [...(b.gives || []), ...(b.takes || [])]) if (!thingIds.has(t)) gap(w, `${k}: "${t}" is not a thing in 25-carry-the-things`);
    for (const t of b.takes || []) if (!all(stories).some(({ b: o }) => o !== b && (o.gives || []).includes(t))) gap(w, `${k}: takes "${t}", which is never given by another storylet`);

    for (const id of b.names || []) {
      const p = personBy.get(id);
      if (!p) gap(w, `${k}: "names: ${id}" is nobody in 20-meet-the-people`);
      else if (properName(p) && !mentions(b.scene, p)) gap(w, `${k}: says "names: ${id}", but its scene never says "${properName(p)}"`);
    }
    for (const id of b.with || []) { const p = personBy.get(id); if (p && properName(p) && blank(p.seenAs)) gap(p.file, `person ${id}: no "seen_as" (what you can see of them before you know their name)`); }

    // Names. The promise and the glimpse come before the scene, so a name learned in it is not known there yet.
    const before = new Set([...namesIn(certain.before(b.key)), ...named(b.needs || [])]);
    const here = new Set([...before, ...(b.names || [])]);
    const uses = [['promise', b.promise, before], ['glimpse', b.glimpse, before], ['scene', b.scene, here], ['more', b.more, here], ['recap', b.recap, here],
      ...(b.callbacks || []).map((c) => [`if ${c.when}`, c.text, new Set([...here, ...namesIn(certain.given(c.when)), ...named([c.when])])])];
    for (const p of people) for (const [part, text, known] of uses) if (!known.has(p.id) && mentions(text, p)) gap(w, `${k}: "${part}" says "${properName(p)}", a name the player cannot have learned yet (say what they look like, or add "names: [${p.id}]" or "needs: [named ${p.id}]")`);
  }

  const done = reachable(stories, story.openings);
  for (const s of stories.filter((x) => (x.beats || []).length)) {
    const openers = all(stories).filter(({ b }) => (b.opens || []).includes(s.id));
    const atTheStart = (story.openings || []).some((o) => (o.opens || []).includes(s.id));
    if (openers.length && !atTheStart && !openers.some(({ b }) => done.has(b.key))) gap(s.file, `arc ${s.id}: nothing can open it (${openers.map(({ b }) => b.key).join(', ')} can never be reached)`);
    else if (s.beats.some((b) => !done.has(b.key))) gap(s.file, `arc ${s.id}: it cannot be finished, because ${s.beats.find((b) => !done.has(b.key)).key} can never be reached`);
  }
  return { scenes: scenes.length };
}
