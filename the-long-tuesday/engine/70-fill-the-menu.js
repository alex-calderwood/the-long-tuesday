// What the player's menu holds: what you carry, what has happened (a recap line for each storylet, oldest first), where you are headed (what
// you set out to do, and the goal you have now), and the script (every word of the story the player has been shown, under its place and time, in the parts 43 gives). A part with nothing in it is empty, and the page leaves it out. Pure.
import { pickWords, fillIn } from './44-choose-the-words.js';
import { asScript } from './43-lay-out-the-script.js';
import { properName } from './09-know-the-names.js';
import { listGoals } from './80-keep-the-goals.js';
import { goalOfTheWalk } from './76-pick-the-opening.js';
import { KIND_LABEL } from '../navigation/30-pick-the-targets.js';

const paragraphs = (text) => String(text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

export function fillTheMenu(session, story) {
  if (!session) return { carrying: [], happened: [], goal: '', script: [] };
  const told = session.told || [];
  const placeName = (t) => (t && (t.where || KIND_LABEL[t.place])) || '';
  const byKey = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
  const arcOf = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, s.id])));
  const nameOf = new Map(story.stories.map((s) => [s.id, s.name]));
  const carrying = (session.carrying || []).map((id) => (story.things || []).find((t) => t.id === id)).filter(Boolean).map(({ id, name, text, icon }) => ({ id, name, text, icon }));
  const recap = (b) => { const t = told.find((x) => x.key === b.key && x.kind === 'scene'); return { key: b.key, text: fillIn(b.recap, { ...pickWords(session, story, arcOf.get(b.key), [b.recap]), ...((t && t.words) || {}) }), where: placeName(t), kind: (t && t.place) || null }; };
  // The stops reached are listed among the scenes: each says how many had been played by then.
  const trip = session.trip || {}, stops = (trip.stops || []).slice(0, trip.reached || 0).map((p, i) => ({ after: p.after || 0, key: `stop-${i + 1}`, text: `Stop ${i + 1}, ${p.name}`, where: '', kind: 'stop', n: i + 1 }));
  const done = session.done || [], at = (n) => stops.filter((x) => Math.min(x.after, done.length) === n).map(({ after: _, ...x }) => x);
  const happened = [...at(0), ...done.flatMap((d, i) => { const b = byKey.get(d.key); return [...(b && b.recap ? [recap(b)] : []), ...at(i + 1)]; })];
  const { current } = listGoals(session, story), setOut = goalOfTheWalk(session, story);

  // The opening first, then everything in the order it was shown. What follows at the same place goes under the same heading.
  const script = [];
  if (session.opening) script.push({ key: '', where: '', time: session.startedAt || 0, lines: paragraphs(session.opening) });
  let head = null;
  // A person is called what the player could call them by then: the name once a scene has taught it, and before that what anybody could see.
  const people = new Map((story.people || []).map((p) => [p.id, p])), known = new Set();
  const called = (by) => { const p = people.get(by); return p ? (properName(p) && !known.has(by) && p.seenAs) || p.name : by; };
  const lay = (t, b) => paragraphs(t.text).flatMap((p) => {
    const by = ((b && b.talk) || []).filter((x) => x.in === p || fillIn(x.in, { ...pickWords(session, story, b.story, [x.in], (session.startedAt || 0) + t.at), ...(t.words || {}) }) === p).flatMap((x) => Array(x.quotes || 1).fill(called(x.by)));
    return asScript(p, by);
  });
  for (const t of told) {
    if (!paragraphs(t.text).length) continue;
    if (!head || head.key !== t.key || head.where !== placeName(t)) { head = { key: t.key, where: placeName(t), time: (session.startedAt || 0) + t.at, lines: [] }; script.push(head); }
    if (t.kind === 'scene' && nameOf.get(arcOf.get(t.key))) head.lines.push({ title: nameOf.get(arcOf.get(t.key)) }); // the name over a scene
    const b = byKey.get(t.key);
    if (t.kind === 'scene') for (const id of (b && b.names) || []) known.add(id);
    head.lines.push(...lay(t, b));
  }
  return { carrying, happened, goal: [setOut && `${setOut.goal}.`, current && current.line].filter(Boolean).join('\n\n'), script };
}
