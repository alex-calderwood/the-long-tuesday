// Who says each quotation. In the writing a speaker stands in square brackets right before the first quotation of a paragraph:
//   [teo] "Got it," he says. "Do you have last Thursday?"
// The mark is taken out before anything is shown or spoken; the Script part of the menu puts the speaker on the line. It covers the other
// quotations of that paragraph, up to the next mark. by: an id from 20-meet-the-people, or plain words ("a customer"). Pure.
const MARK_OR_QUOTE = /\[([^[\]\n]+)\]\s*(?=["\u201C])|"([^"]*)"|\u201C([^\u201D]*)\u201D/g;

// What one person says in a paragraph, as one line, without the "he says" between: a comma that led to it becomes a full stop.
export function oneLine(parts) {
  return parts.map((p) => p.trim()).filter(Boolean).map((p, i, all) => {
    const next = all[i + 1];
    if (/,$/.test(p) && (next === undefined || /^\p{Lu}/u.test(next))) return p.replace(/,$/, '.');
    return next === undefined && /[\p{L}\p{N}]$/u.test(p) ? `${p}.` : p;
  }).join(' ');
}

// { text: without the marks, talk: [{ in: the paragraph it is said in, by, words, quotes: how many }] }. by is '' where nobody is marked.
export function takeOutTheMarks(marked) {
  const talk = [];
  const text = String(marked || '').split('\n\n').map((p) => {
    const said = [];
    let by = '';
    const plain = p.replace(MARK_OR_QUOTE, (all, mark, straight, curly) => {
      if (mark !== undefined) { by = mark.trim(); return ''; }
      const words = straight ?? curly;
      const last = said.at(-1);
      if (last && last.by === by) last.parts.push(words); else said.push({ by, parts: [words] });
      return all;
    });
    for (const s of said) talk.push({ in: plain, by: s.by, words: oneLine(s.parts), quotes: s.parts.length });
    return plain;
  }).join('\n\n');
  return { text, talk };
}

// A storylet with its marks taken out of every part that is told, and the lines in "talk".
export function markStorylet(b) {
  const talk = [];
  const out = (t) => { const r = takeOutTheMarks(t); talk.push(...r.talk); return r.text; };
  return { ...b, glimpse: out(b.glimpse), scene: out(b.scene), more: out(b.more), callbacks: (b.callbacks || []).map((c) => ({ ...c, text: out(c.text) })), talk };
}
