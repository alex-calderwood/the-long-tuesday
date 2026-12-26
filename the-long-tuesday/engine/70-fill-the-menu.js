// What the player's menu holds: what you carry, what has happened (a recap line for each storylet, oldest first), where you are headed (the
// goal you have now), and the script (every line of dialogue so far under its place and time, with its speaker). In the script people go by
// what the player knew when the line was said: what you can see of them, then their name once it has been spoken. A part with nothing in it is empty, and the page leaves it out. Pure.
import { pickWords, fillIn } from './44-choose-the-words.js';
import { calledNow, mentions } from './09-know-the-names.js';
import { spokenLines } from './41-split-the-sentences.js';
import { listGoals } from './80-keep-the-goals.js';
import { KIND_LABEL } from '../navigation/30-pick-the-targets.js';

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function fillTheMenu(session, story) {
  if (!session) return { carrying: [], happened: [], goal: '', script: [] };
  const told = session.told || [];
  const placeName = (t) => (t && (t.where || KIND_LABEL[t.place])) || '';
  const byKey = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
  const arcOf = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, s.id])));
  const carrying = (session.carrying || []).map((id) => (story.things || []).find((t) => t.id === id)).filter(Boolean).map(({ id, name, text, icon }) => ({ id, name, text, icon }));
  const happened = (session.done || []).map((d) => byKey.get(d.key)).filter((b) => b && b.recap).map((b) => { const t = told.find((x) => x.key === b.key && x.kind === 'scene'); return { key: b.key, text: fillIn(b.recap, { ...pickWords(session, story, arcOf.get(b.key), [b.recap]), ...((t && t.words) || {}) }), where: placeName(t), kind: (t && t.place) || null }; });
  const { current } = listGoals(session, story);

  // A name is known from the paragraph that says it on. One that no kept scene says (an older saved game) was learned before them all.
  const namesIn = (t, text) => { const b = byKey.get(t.key); return story.people.filter((p) => (!b || (b.names || []).includes(p.id)) && mentions(text, p)).map((p) => p.id); };
  const said = new Set(told.flatMap((t) => namesIn(t, t.text)));
  const known = new Set((session.named || []).filter((id) => !said.has(id)));
  const called = (by) => { const p = story.people.find((x) => x.id === by); return capital(p ? calledNow(p, [...known]) : by); };
  const script = [];
  let head = null; // the place being told, so what follows at the same place goes under the same heading
  for (const t of told) {
    if (!head || head.key !== t.key || head.where !== placeName(t)) head = { key: t.key, where: placeName(t), time: (session.startedAt || 0) + t.at, lines: [] };
    // The lines of talk as they were said, with the words this walk had.
    const talk = ((byKey.get(t.key) || {}).talk || []).map((x) => ({ ...x, in: fillIn(x.in, t.words || {}), words: fillIn(x.words, t.words || {}) }));
    for (const paragraph of String(t.text || '').split('\n\n')) {
      for (const id of namesIn(t, paragraph)) known.add(id);
      const here = talk.filter((x) => x.in === paragraph);
      const lines = here.length ? here.filter((x, i) => here.findIndex((y) => y.by === x.by && y.words === x.words) === i).map((x) => ({ who: called(x.by), words: x.words })) : spokenLines(paragraph).map((words) => ({ who: '', words }));
      head.lines.push(...lines);
    }
    if (head.lines.length && !script.includes(head)) script.push(head);
  }
  return { carrying, happened, goal: current ? current.line || '' : '', script };
}
