// Plays the recorded voices: the files in narration/, one at a time. Without that folder, or without one of its files, has() or play() says so and the
// device's own voice reads instead. An <audio> element, not Web Audio like the music: an iPhone with its ringer off silences the other.
import { nameOf, paragraphsOf, READERS, RECORDED, DEVICE } from './22-find-the-recording.js';

const WAIT_MS = 4000; // a recording that takes longer to arrive than this is not waited for
const KEEP = 40; // recordings kept once fetched
const NOTHING = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${'gICA'.repeat(133)}`; // a twentieth of a second of silence

export function makeRecordings({ Sound = globalThis.Audio, fetchFn = (...a) => fetch(...a), urlOf = (blob) => URL.createObjectURL(blob), letGo = (url) => URL.revokeObjectURL(url), folder = './narration/', wait = WAIT_MS } = {}) {
  let lines = {}, reader = RECORDED, el = null, playing = null, awake = false;
  const kept = new Map(); // the file's address: a promise of what to play
  const element = () => (el ||= new Sound());
  const fileOf = (text) => { const name = nameOf(text), turn = lines[name]; return !READERS[turn] || reader === DEVICE ? null : `${folder}${READERS[turn].id}/${name}.m4a`; };
  const get = (file) => {
    if (!kept.has(file)) {
      const got = fetchFn(file).then(async (r) => {
        // A server may answer a missing file with a page.
        if (!r.ok || /text|json/.test(r.headers.get('content-type') || '')) throw new Error('no recording');
        return urlOf(await r.blob());
      });
      got.catch(() => kept.delete(file)); // asked for again next time
      kept.set(file, got);
      if (kept.size > KEEP) { const [oldest, url] = kept.entries().next().value; kept.delete(oldest); url.then(letGo, () => {}); }
    }
    return kept.get(file);
  };
  const quiet = () => { if (el) { el.onended = el.onerror = null; el.pause(); } };
  return {
    // Which passages there are. Quietly none without the folder.
    async load() {
      try { const r = await fetchFn(`${folder}lines.json`); if (r.ok) lines = (await r.json()).lines || {}; } catch { lines = {}; }
      return Object.keys(lines).length;
    },
    any: () => !!Sound && Object.keys(lines).length > 0,
    has: (text) => !!Sound && !!fileOf(text),
    reader: () => reader,
    pick(id) { reader = id === DEVICE ? DEVICE : RECORDED; },
    // Fetch it now, for soon.
    ready(text) { const file = fileOf(text); if (file) get(file).catch(() => {}); },
    // Exactly one of ended and failed is called, unless stop() comes first.
    play(text, { ended, failed }) {
      const mine = playing = { started: false }, still = () => playing === mine;
      const over = (tell) => { if (!still()) return; clearTimeout(timer); playing = null; quiet(); tell(); };
      const timer = setTimeout(() => over(failed), wait), file = fileOf(text);
      if (!file) { over(failed); return; }
      get(file).then((url) => {
        if (!still()) return null;
        clearTimeout(timer);
        const a = element();
        a.onended = () => over(ended); a.onerror = () => over(failed);
        a.src = url;
        return Promise.resolve(a.play()).then(() => { mine.started = true; });
      }).catch(() => over(failed));
    },
    stop() { playing = null; quiet(); },
    // Something else, such as a phone call, has stopped it part way.
    isStuck: () => !!playing && playing.started && !!el && el.paused,
    // An iPhone plays only what was first played inside a tap. Nothing is heard.
    wake() { if (awake || !Sound || playing) return; awake = true; const a = element(); a.src = NOTHING; Promise.resolve(a.play()).catch(() => {}); },
  };
}
export const readyAll = (recordings, text) => { for (const p of paragraphsOf(text)) recordings.ready(p); };
