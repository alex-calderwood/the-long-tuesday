// Read the pre-written text aloud with the browser's own voice. Nothing is sent anywhere.
const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let muted = false;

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

export const canSpeak = () => !!synth;
export const isSpeaking = () => !!synth && (synth.speaking || synth.pending);
export const isMuted = () => muted;
export function setMuted(m) { muted = !!m; if (muted) stop(); }
export function stop() { if (synth) synth.cancel(); }

// queue: true adds to what is already being said; otherwise it replaces it.
export function speak(text, { queue = false } = {}) {
  if (!synth || muted || !text) return;
  if (!queue) synth.cancel();
  for (const part of chunk(text)) synth.speak(new SpeechSynthesisUtterance(part));
}
