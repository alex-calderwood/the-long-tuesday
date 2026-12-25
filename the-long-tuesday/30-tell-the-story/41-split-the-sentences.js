// Cuts a passage into sentences without cutting a quotation in two, and picks out the spoken ones. Pure.
// Used by the voice (so it can stop at the end of a sentence) and by the Script part of the menu.
const SPEAKS = /\b(says?|asks?|calls?|shouts?|answers?|replies|reads?|whispers?|adds?|sings?|tells?|announces?|yells?|repeats?|writes?|mutters?)\b/;
const TITLE = /\b(Mr|Mrs|Ms|Dr|St|No|Ave|Prof|Sgt|Jr|Sr|vs|[A-Z])\.$/;

function splitParagraph(p) {
  const out = [];
  let open = false, start = 0;
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '"') open = !open;
    else if (c === '\u201C') open = true;
    else if (c === '\u201D') open = false;
    if (open) continue;
    const quoted = c === '"' || c === '\u201D';
    const end = quoted ? /[.!?]/.test(p[i - 1] || '') : /[.!?]/.test(c);
    if (!end || !(i + 1 >= p.length || /\s/.test(p[i + 1]))) continue;
    if (c === '.' && TITLE.test(p.slice(start, i + 1))) continue;
    const rest = p.slice(i + 1).trimStart();
    // "Is it raining?" asks Teo. / "Is it raining?" Teo asks. The speaker stays with what was said.
    if (quoted && /^[a-z]/.test(rest)) continue;
    if (quoted && /[!?]/.test(p[i - 1]) && /^[A-Z]/.test(rest) && SPEAKS.test(rest.split(/[.!?"\u201C]/)[0].split(/\s+/).slice(0, 7).join(' '))) continue;
    out.push(p.slice(start, i + 1).trim());
    start = i + 1;
  }
  const last = p.slice(start).trim();
  // A quotation left open: cut what is left at its full stops.
  if (last) out.push(...(open ? last.split(/(?<=[.!?])\s+/) : [last]));
  return out;
}

export const sentencesOf = (text) => String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean).flatMap(splitParagraph);
export const spokenLines = (text) => sentencesOf(text).filter((s) => /["\u201C]/.test(s));
