// The background music: two quiet loops, served by the game itself. One is for walking; the other fades in over it for a Sighting and a scene, from its
// beginning each time. The music starts at the first tap (a browser allows no sound before one), goes down while the voice speaks, and stops while the page is hidden. Web Audio, not an <audio> element: it loops with no gap, and it can turn
// the music down on an iPhone, where a page cannot set an element's volume.
export const MUSIC_URL = './ui/music/endless-moons.m4a';
// The file is this long before it repeats, then goes on a little, so that any stretch of this length joins up with itself.
export const LOOP_SECONDS = 160;
const LOOP_FROM = 0.2;
export const SCENE_URL = './ui/music/quiet-corner.m4a', SCENE_SECONDS = 96; // build/60 writes it
export const LOUD = 0.3, UNDER_VOICE = 0.1;
const FADE = 0.5; // seconds, about
export const CROSS = 0.9; // one piece into the other: nearly done after three times this

export function makeMusic({ Context = globalThis.AudioContext || globalThis.webkitAudioContext, fetchFn = (...a) => fetch(...a), url = MUSIC_URL, sceneUrl = SCENE_URL } = {}) {
  let on = true, hidden = false, under = false, tapped = false, inScene = false;
  let ctx = null, gain = null, loading = null, sceneSound = null, walk = null, scene = null;
  const open = () => { if (!ctx) { ctx = new Context(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); } };
  const settle = () => {
    if (!ctx || !tapped) return;
    gain.gain.setTargetAtTime(on ? (under ? UNDER_VOICE : LOUD) : 0, ctx.currentTime, FADE);
    const go = on && !hidden;
    if (go && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!go && ctx.state === 'running') ctx.suspend().catch(() => {});
  };
  const load = async (from) => {
    const r = await fetchFn(from);
    if (!r.ok) throw new Error('no music');
    return ctx.decodeAudioData(await r.arrayBuffer());
  };
  const play = (sound, seconds) => {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = sound; source.loop = true; source.loopStart = LOOP_FROM; source.loopEnd = LOOP_FROM + seconds;
    level.gain.value = 0; source.connect(level); level.connect(gain); source.start(0, LOOP_FROM);
    return { source, level };
  };
  const fade = (track, to) => track.level.gain.setTargetAtTime(to, ctx.currentTime, CROSS);
  // Without the second piece (no connection when it was asked for) the walking music just goes on.
  const mix = () => {
    const wanted = inScene && !!sceneSound;
    if (!walk || wanted === !!scene) return;
    if (wanted) { scene = play(sceneSound, SCENE_SECONDS); fade(scene, 1); fade(walk, 0); }
    else { fade(scene, 0); fade(walk, 1); scene.source.stop(ctx.currentTime + CROSS * 6); scene = null; }
  };
  const begin = () => {
    if (!Context || !on || !tapped) return null;
    open();
    settle();
    // Not there this time (no connection): the next tap tries again.
    loading ||= (async () => {
      if (!walk) { walk = play(await load(url), LOOP_SECONDS); walk.level.gain.value = 1; settle(); }
      sceneSound = await load(sceneUrl);
      mix();
    })().catch(() => { loading = null; });
    return loading;
  };
  return {
    // Opening the sound takes a browser up to half a second, in which nothing on the page moves. Done on the start page, before the first tap.
    ready() { if (Context && on) { open(); if (ctx.state === 'running') ctx.suspend().catch(() => {}); } },
    tap() { tapped = true; return begin(); },
    isOn: () => on,
    setOn(x) { on = !!x; settle(); return begin(); },
    // A Sighting or a scene is on the screen, or still being read.
    scene(x) { if (inScene !== !!x) { inScene = !!x; mix(); } },
    hide(x) { hidden = !!x; settle(); },
    underVoice(x) { if (under !== !!x) { under = !!x; settle(); } },
  };
}
