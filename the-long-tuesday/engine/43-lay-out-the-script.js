// Turns a told paragraph into the parts of a film script: what happens, and what somebody says. Every word stays, in the order it was told.
//   Teo looks up. "Got it," he says. "Do you have last Thursday?"
// is an action (a string), then a speech: { by: 'teo', parts: [{ say: 'Got it.' }, { aside: 'he says' }, { say: 'Do you have last Thursday?' }] }.
// The words that only say who is speaking go in brackets under the name, as a script does it. What else happens is an action. Pure.
const QUOTE = /"([^"]*)"|\u201C([^\u201D]*)\u201D/g;
const SENTENCES = /[^.!?]+(?:[.!?]+(?=\s|$)|$)|[.!?]+/g;
const tidy = (s) => s.replace(/\s+/g, ' ').trim();

// speakers: who says each quotation, in order. '' where nobody is marked.
export function asScript(paragraph, speakers = []) {
  const out = [], text = String(paragraph || '');
  let speech = null, before = '', from = 0, n = 0;
  const act = (words) => { if (words) { out.push(words); speech = null; } };
  // Between and after quotations. A sentence that goes on from the quotation belongs to it: after a comma, or with a small letter.
  const between = (raw) => {
    const words = tidy(raw);
    if (!words) return;
    if (!speech || !(/,$/.test(before) || /^[\p{Ll},]/u.test(words))) { act(words); return; }
    const [first = '', ...rest] = words.match(SENTENCES) || [];
    speech.parts.push({ aside: tidy(first).replace(/^,\s*/, '').replace(/[.,:]$/, '') });
    act(tidy(rest.join('')));
  };
  for (const q of text.matchAll(QUOTE)) {
    between(text.slice(from, q.index));
    const by = speakers[n] || '', say = tidy(q[1] ?? q[2]);
    n++; from = q.index + q[0].length; before = say;
    if (!speech || speech.by !== by) { speech = { by, parts: [] }; out.push(speech); }
    speech.parts.push({ say });
  }
  between(text.slice(from));
  // The comma that led to "he says" closes the sentence, unless the sentence goes on after it.
  for (const s of out) {
    if (typeof s === 'string') continue;
    const said = s.parts.filter((p) => 'say' in p);
    said.forEach((p, i) => { const next = said[i + 1]; if (/,$/.test(p.say) && (!next || /^\p{Lu}/u.test(next.say))) p.say = p.say.replace(/,$/, '.'); });
  }
  return out;
}

// Inside or outside, for the heading of a scene. A scene starts with where the player is.
export const isInside = (scene) => /^You are (?:inside |at the counter |in an? (?:café|library|shop|store|museum|church|station)(?!\p{L}))/u.test(String(scene || ''));
