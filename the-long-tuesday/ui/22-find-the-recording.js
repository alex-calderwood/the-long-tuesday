// The story read by recorded voices, two of them, an arc each in turn. Each passage has a recording under a name made from its exact words, so an edited line no longer finds its old
// recording and is read by the device's own voice until it is recorded again (npm run narrate). Pure.
// A scene is recorded a paragraph at a time. What can be cut short because its place has gone by, a glimpse, is recorded a sentence at a time.
import { sentencesOf } from '../engine/41-split-the-sentences.js';

export const READERS = [{ id: 'michael', name: 'Michael' }, { id: 'fable', name: 'Fable' }];
export const RECORDED = 'recorded', DEVICE = 'device'; // what the player can pick
export const paragraphsOf = (text) => String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean);
export const SAMPLES = READERS.map((r, i) => `${r.name} reads ${i ? 'the others' : 'some of the stories'}.`); // each says their own

const tidy = (text) => String(text || '').replace(/\s+/g, ' ').trim();
// cyrb53, a small public-domain hash by bryc: 53 bits, as letters and digits.
export function nameOf(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of tidy(text)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

// What to hand to the voice, in order: { text, clip }. clip: there is a recording of it. has(text) says so; split cuts the rest up for the device.
// short: a sentence at a time, whatever there is.
export function piecesOf(text, { has, split, short = false }) {
  return paragraphsOf(text).flatMap((p) => {
    if (!short && has(p)) return [{ text: p, clip: true }];
    const sentences = sentencesOf(p).map((t) => ({ text: t, clip: has(t) }));
    return sentences.some((s) => s.clip) ? sentences : (short ? sentences : split(p).map((t) => ({ text: t, clip: false })));
  });
}

// Which of the two reads an arc: they take turns, in the order of the files.
export const readerOfArc = (story, id) => { const i = story.stories.findIndex((s) => s.id === id); return READERS[Math.max(0, i) % READERS.length].id; };
