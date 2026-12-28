// Everything the recorded voices read: { name, text, reader, end }. A passage whose words change ($color) is listed once for each word. A sentence with the
// name of the destination in it is left out, and the device's own voice says that one.
import { sentencesOf } from '../engine/41-split-the-sentences.js';
import { usesIn, fillIn, useRita } from '../engine/44-choose-the-words.js';
import { nameOf, paragraphsOf, readerOfArc, READERS, SAMPLES } from '../ui/22-find-the-recording.js';

const PARAGRAPH = 0.45, SENTENCE = 0.2; // seconds of quiet after it

function everyWay(text, words) {
  const sets = [...new Set(usesIn(text).map((u) => u.name))].map((n) => words.find((w) => w.name === n)).filter(Boolean);
  let ways = [{}];
  for (const set of sets) ways = ways.flatMap((w) => set.words.map((word) => ({ ...w, [set.name]: word })));
  return ways.map((w) => fillIn(text, w));
}

export function listTheNarration(story, rita) {
  useRita(rita);
  const lines = new Map();
  const add = (text, reader, end) => {
    for (const t of everyWay(text, story.words || [])) {
      const name = nameOf(t), had = lines.get(name);
      if (had && had.text !== t) throw new Error(`two passages have the name ${name}: ${had.text} / ${t}`);
      lines.set(name, { name, text: t, reader: had ? had.reader : reader, end: Math.max(end, had ? had.end : 0) });
    }
  };
  const fixed = (t) => !/\$destination\b/.test(t);
  const paragraphs = (text, reader) => { for (const p of paragraphsOf(text)) if (fixed(p)) add(p, reader, PARAGRAPH); else for (const s of sentencesOf(p).filter(fixed)) add(s, reader, SENTENCE); };
  const sentences = (text, reader) => { for (const s of sentencesOf(text)) if (fixed(s)) add(s, reader, SENTENCE); };
  for (const arc of story.stories) {
    const reader = readerOfArc(story, arc.id);
    for (const b of arc.beats) {
      sentences(b.glimpse, reader); sentences(b.more, reader); paragraphs(b.more, reader); paragraphs(b.scene, reader);
      for (const c of b.callbacks || []) paragraphs(c.text, reader);
    }
  }
  const openerReader = (id) => { const o = (story.openings || []).find((x) => x.id === id); return o && (o.opens || []).length ? readerOfArc(story, o.opens[0]) : READERS[0].id; };
  for (const o of story.openings || []) for (const t of [o.opening, o.nowhere, o.unfinished]) paragraphs(t, openerReader(o.id));
  story.endings.forEach((e, i) => paragraphs(e.text, (e.opening || []).length ? openerReader(e.opening[0]) : READERS[i % READERS.length].id));
  for (const x of story.exercises) for (const l of x.lines) paragraphs(l, READERS[0].id);
  for (const t of ['Pass the weights.', 'Time is up.', 'How did the set go?']) paragraphs(t, READERS[0].id);
  SAMPLES.forEach((t, i) => paragraphs(t, READERS[i].id));
  return [...lines.values()];
}
