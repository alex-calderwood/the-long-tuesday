// What the player's menu holds: what you carry, what has happened (a recap line for each storylet, oldest first), where you are headed (the
// goal you have now), and the script (every line of dialogue so far under its place and time). People go by what you can see of them until
// their name is learned. A part with nothing in it is empty, and the page leaves it out. Pure.
import { calledNow } from './09-know-the-names.js';
import { spokenLines } from './41-split-the-sentences.js';
import { listGoals } from './80-keep-the-goals.js';
import { KIND_LABEL } from '../35-find-your-way/30-pick-the-targets.js';

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function fillTheMenu(session, story) {
  if (!session) return { carrying: [], happened: [], goal: '', script: [] };
  const told = session.told || [];
  const placeName = (t) => (t && (t.where || KIND_LABEL[t.place])) || '';
  const byKey = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
  const carrying = (session.carrying || []).map((id) => (story.things || []).find((t) => t.id === id)).filter(Boolean).map(({ id, name, text, icon }) => ({ id, name, text, icon }));
  const happened = (session.done || []).map((d) => byKey.get(d.key)).filter((b) => b && b.recap).map((b) => ({ key: b.key, text: b.recap, where: placeName(told.find((t) => t.key === b.key && t.kind === 'scene')) }));
  const { current } = listGoals(session, story);

  const cast = (ids) => ids.map((id) => story.people.find((p) => p.id === id)).filter(Boolean).map((p, i) => (i ? String : capital)(calledNow(p, session.named)));
  const script = [];
  let head = null; // the place being told, so what follows at the same place goes under the same heading
  for (const t of told) {
    const lines = spokenLines(t.text);
    if (!head || head.key !== t.key || head.where !== placeName(t)) head = { key: t.key, where: placeName(t), time: (session.startedAt || 0) + t.at, with: [], lines: [] };
    head.with = [...new Set([...head.with, ...(t.with || [])])];
    head.lines.push(...lines);
    if (lines.length && !script.includes(head)) script.push(head);
  }
  return { carrying, happened, goal: current ? current.line || '' : '', script: script.map(({ with: ids, key, where, time, lines }) => ({ key, where, time, cast: cast(ids), lines })) };
}
