// The background music: one quiet loop, served by the game itself. It starts at the first tap (a browser allows no sound before one), goes
// down while the voice speaks, and stops while the page is hidden. Web Audio, not an <audio> element: it loops with no gap, and it can turn
// the music down on an iPhone, where a page cannot set an element's volume.
export const MUSIC_URL = './ui/music/endless-moons.m4a';
// The file is this long before it repeats, then goes on a little, so that any stretch of this length joins up with itself.
export const LOOP_SECONDS = 160;
const LOOP_FROM = 0.2;
export const LOUD = 0.3, UNDER_VOICE = 0.1;
const FADE = 0.5; // seconds, about

export function makeMusic({ Context = globalThis.AudioContext || globalThis.webkitAudioContext, fetchFn = (...a) => fetch(...a), url = MUSIC_URL } = {}) {
  let on = true, hidden = false, under = false, tapped = false;
  let ctx = null, gain = null, loading = null;
  const open = () => { if (!ctx) { ctx = new Context(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); } };
  const settle = () => {
    if (!ctx || !tapped) return;
    gain.gain.setTargetAtTime(on ? (under ? UNDER_VOICE : LOUD) : 0, ctx.currentTime, FADE);
    const go = on && !hidden;
    if (go && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!go && ctx.state === 'running') ctx.suspend().catch(() => {});
  };
  const begin = () => {
    if (!Context || !on || !tapped) return null;
    open();
    settle();
    // Not there this time (no connection): the next tap tries again.
    loading ||= (async () => {
      const r = await fetchFn(url);
      if (!r.ok) throw new Error('no music');
      const sound = await ctx.decodeAudioData(await r.arrayBuffer());
      const source = ctx.createBufferSource();
      source.buffer = sound; source.loop = true; source.loopStart = LOOP_FROM; source.loopEnd = LOOP_FROM + LOOP_SECONDS;
      source.connect(gain); source.start(0, LOOP_FROM);
      settle();
    })().catch(() => { loading = null; });
    return loading;
  };
  return {
    // Opening the sound takes a browser up to half a second, in which nothing on the page moves. Done on the start page, before the first tap.
    ready() { if (Context && on) { open(); if (ctx.state === 'running') ctx.suspend().catch(() => {}); } },
    tap() { tapped = true; return begin(); },
    isOn: () => on,
    setOn(x) { on = !!x; settle(); return begin(); },
    hide(x) { hidden = !!x; settle(); },
    underVoice(x) { if (under !== !!x) { under = !!x; settle(); } },
  };
}
