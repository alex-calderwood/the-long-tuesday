// Read the pre-written text aloud. The story has recorded voices (22 and 23); directions, and any passage with no recording, are read by the
// device's own voice. Nothing is sent anywhere.
import { sentencesOf } from '../engine/41-split-the-sentences.js';
import { piecesOf, READERS, RECORDED, DEVICE, SAMPLES } from './22-find-the-recording.js';
import { makeRecordings, readyAll } from './23-play-the-recording.js';
import { goodVoices, voiceFor, voiceAfter, plainName, forSpeech } from './21-choose-the-voice.js';

const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;

// Split text into pieces short enough that phones do not cut them off.
export function chunk(text, max = 220) {
  const out = [];
  for (const para of String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
    let cur = '';
    for (const sentence of para.split(/(?<=[.!?])\s+/)) {
      if (cur && (cur + ' ' + sentence).length > max) { out.push(cur); cur = sentence; }
      else cur = cur ? cur + ' ' + sentence : sentence;
    }
    if (cur) out.push(cur);
  }
  return out;
}

// The voice. It hands the phone one piece at a time and keeps the rest here, so what is about a place can be dropped when that place
// is behind you, and the sentence being spoken still finishes.
//   about: the storylet whose place this is about; it goes a sentence at a time.
//   whole: told to the end whatever comes, so nothing goes ahead of it and drop leaves it.
//   keep: still said when a telling takes the place of what is waiting.
//   queue: after everything already waiting. first: ahead of it (but not of a telling that is to be whole). quiet: instead of it. With none of these it cuts in at once.
export const RATE = 0.95; // a little slower than the browser's own, for a story heard outdoors
const QUIET_MS = 1500; // some phones never say that a piece has ended: this long after it began, silence means it has
export function makeVoice(synth, { Utterance = typeof SpeechSynthesisUtterance === 'undefined' ? null : SpeechSynthesisUtterance, now = () => performance.now(), lang = globalThis.navigator && navigator.language, recordings = null } = {}) {
  let muted = false, picked = null;
  // Asked each time: a browser fills the list a while after the page has opened.
  const all = () => (synth && synth.getVoices ? synth.getVoices() : []), own = /^en-/i.test(lang || '') ? lang : 'en-US';
  let waiting = []; // { text, about, whole, clip }. clip: a recording of it is there
  let current = null; // the piece being spoken: { u, at }, or { clip, at }
  const next = () => {
    if (current || !waiting.length) return;
    const piece = waiting.shift();
    if (piece.clip) {
      const mine = current = { clip: true, at: now() }, then = (go) => () => { if (current === mine) { current = null; go(); next(); } };
      // It did not come, or the browser would not play it: the device reads this one.
      recordings.play(piece.text, { ended: then(() => {}), failed: then(() => { waiting = [...chunk(piece.text).map((text) => ({ ...piece, text, clip: false })), ...waiting]; }) });
      return;
    }
    if (!synth) { next(); return; }
    const u = new Utterance(forSpeech(piece.text)), reader = voiceFor(all(), picked, own);
    u.rate = RATE;
    if (reader) { u.voice = reader; u.lang = reader.lang; }
    current = { u, at: now() };
    u.onend = u.onerror = () => { if (current && current.u === u) { current = null; next(); } };
    synth.speak(u);
  };
  const stop = () => { waiting = []; current = null; if (recordings) recordings.stop(); if (synth) synth.cancel(); };
  const canRead = () => !!synth || !!(recordings && recordings.any());
  const cut = (text, about, whole) => (recordings && recordings.any() ? piecesOf(text, { has: recordings.has, split: chunk, short: !!about && !whole }) : (about ? sentencesOf(text) : chunk(text)).map((t) => ({ text: t })));
  return {
    speak(text, { queue = false, first = false, quiet = false, about = null, whole = false, keep = false } = {}) {
      if (!canRead() || muted || !text) return;
      const pieces = cut(text, about, whole).map((p) => ({ ...p, about, whole, keep }));
      for (const p of pieces) if (p.clip) recordings.ready(p.text);
      if (!queue && !first && !quiet) stop();
      const i = waiting.findLastIndex((p) => p.whole) + 1;
      waiting = first ? [...waiting.slice(0, i), ...pieces, ...waiting.slice(i)] : quiet ? [...waiting.filter((p) => p.keep), ...pieces] : [...waiting, ...pieces];
      next();
    },
    // Forget what is still waiting about a place. Returns it, so it can be said if the player turns around.
    drop(about) {
      const isGone = (p) => p.about === about && !p.whole;
      const gone = waiting.filter(isGone);
      waiting = waiting.filter((p) => !isGone(p));
      return gone.map((p) => p.text).join(' ');
    },
    tick() {
      if (current && current.clip) { if (recordings.isStuck() && now() - current.at >= QUIET_MS) { recordings.stop(); current = null; next(); } return; }
      if (current && !synth.speaking && !synth.pending && now() - current.at >= QUIET_MS) { current = null; next(); }
    },
    stop,
    canRead,
    isSpeaking: () => (!!current || waiting.length > 0),
    isMuted: () => muted,
    // The voice that reads. name is empty when there is no choice to offer.
    narrator: () => (goodVoices(all(), own).length > 1 ? plainName(voiceFor(all(), picked, own)) : ''),
    pickNarrator(uri) { picked = uri || null; },
    nextNarrator() { const v = voiceAfter(all(), picked, own); if (v) picked = v.voiceURI; return picked; },
    setMuted(m) { muted = !!m; if (muted) stop(); },
  };
}

const recordings = makeRecordings();
const voice = makeVoice(synth, { recordings });
if (synth || globalThis.Audio) setInterval(voice.tick, 250);
export const loadRecordings = () => recordings.load();
export const wakeRecordings = () => recordings.wake();
// A scene the player is on their way to.
export const readySoon = (text) => { if (!isMuted()) readyAll(recordings, text); };
// Who reads the story. Empty without recordings: then there is only the device's own voice.
export const reader = () => (!recordings.any() ? '' : recordings.reader() === DEVICE ? 'Device voice' : READERS.map((r) => r.name).join(' and '));
export const pickReader = (id) => recordings.pick(id);
export function nextReader() { recordings.pick(recordings.reader() === DEVICE || !synth ? RECORDED : DEVICE); return recordings.reader(); }
export const readerSample = () => (recordings.reader() === DEVICE ? 'This is how the story will sound.' : SAMPLES.join('\n'));
// An iPhone lets a page speak only once it has spoken inside a tap. Nothing is heard.
export const wakeVoice = () => { if (synth && !isMuted()) synth.speak(new SpeechSynthesisUtterance('')); };
export const canSpeak = () => voice.canRead();
export const { speak, drop, stop, isSpeaking, isMuted, setMuted, narrator, pickNarrator, nextNarrator } = voice;
