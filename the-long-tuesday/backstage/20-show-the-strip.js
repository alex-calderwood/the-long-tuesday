// The test walk, in the real game (?pretend=1): the pretend walker stands in for the phone's location, and a strip
// at the bottom says where to walk. Loaded only in that mode.
import { makeWalker, makeClock, PACES, FIRST_SPEED, TIMES, SAMPLE } from './10-pretend-a-walker.js';

const TICK_MS = 250;

// What the buttons walk to: the name of each place on screen, or nothing.
export const walkButtons = (ways) => [0, 1, 2, 3].map((i) => (ways[i] ? ways[i].name : ''));

// Which button is the one in use: 'stand', 'away', or the number of the place it walks to.
export const inUse = (doing, ways) => (doing.what === 'toward' ? String(ways.findIndex((w) => w.lat === doing.lat && w.lon === doing.lon)) : doing.what);
// The line over the buttons: what the walker is doing, and how fast.
export function sayDoing(doing, fast, places = 1) {
  if (doing.what === 'stand') return ['Standing still', ''];
  const [v, name] = PACES.find(([x]) => x === doing.speed) || [doing.speed, 'Walk'];
  return [doing.what === 'away' ? (places ? 'Going away from every place' : 'Walking on') : `Going to ${doing.name}`, `${name}, ${v} m/s${fast > 1 ? `, ${fast}x time` : ''}`];
}

// The walker stops when the game says a place has been reached, and stays until a button is pressed. Only the moment of arriving
// counts, so a button pressed while the scene is still on screen walks on. at: 'scene', 'sighting' or ''.
export function stopOnArrival(walker) {
  let was = '';
  return (at) => { if (at && at !== was) walker.stand(); was = at; };
}

// Where a simulated walk starts: where this browser is, if it says; else where the last walk ended; else a sample.
const ASK_MS = 10000;
export function lastPlace(saves) {
  for (const raw of saves) try { const p = JSON.parse(raw).session.walk.path.at(-1); if (Number.isFinite(p.lat) && Number.isFinite(p.lon)) return { lat: p.lat, lon: p.lon }; } catch { /* no such walk */ }
  return null;
}
const realPlace = () => new Promise((done) => {
  if (!navigator.geolocation) { done(null); return; }
  setTimeout(done, ASK_MS, null);
  navigator.geolocation.getCurrentPosition((p) => done({ lat: p.coords.latitude, lon: p.coords.longitude }), () => done(null), { timeout: ASK_MS, maximumAge: 600000 });
});
const saved = () => { try { return ['running-story-pretend', 'running-story-game'].map((k) => localStorage.getItem(k)); } catch { return []; } };

// ways: the places on screen now. atPlace: 'scene' while the game tells one, 'sighting' while something new has the screen, else ''. choosing: which
// of the ways is that new thing, or -1. turn: the corner it is seen from. streets: the ones on the map, which the walker keeps to. from: where to start, when the player is already somewhere. Returns what watchSpeed wants
// in place of the browser, and stop(), which takes the strip away. The clock goes on from the time it had reached, so nothing in the walk is ever in the future.
export function startPretend(ways, atPlace = () => '', { from = null, choosing = () => -1, turn = () => null, streets = () => null } = {}) {
  const realNow = Date.now.bind(Date);
  const clock = makeClock(realNow);
  Date.now = () => Math.round(clock.now()); // every timer in the game reads this clock
  const walker = makeWalker(SAMPLE, { streets });
  const listeners = new Map();
  const arrive = stopOnArrival(walker);
  let id = 0, last = clock.now(), fast = 1, placed = null;
  // Settled the first time the game asks for a location, so the browser's own question comes from that tap.
  const settle = () => { placed ||= realPlace().then((real) => { const p = real || lastPlace(saved()); if (p) walker.place(p); else sample = `, from a sample location: ${SAMPLE.name}`; ready = true; }); };
  let ready = false, sample = '';
  if (from) { walker.place(from); ready = true; placed = Promise.resolve(); }
  // Time runs fast only while walking.
  const setTime = () => { const f = walker.walking ? fast : 1; if (clock.factor !== f) clock.setFactor(f); };
  const ticking = setInterval(() => {
    arrive(atPlace());
    setTime();
    const now = clock.now();
    const coords = walker.tick(Math.min(5, (now - last) / 1000));
    last = now;
    if (ready) for (const give of listeners.values()) give({ coords, timestamp: now });
  }, TICK_MS);

  const strip = document.createElement('div');
  strip.id = 'pretend';
  strip.innerHTML = `<div class="pretend-title"><span class="pretend-name">Simulated walk</span><span class="pretend-doing" role="status"></span><span class="pretend-speed"><span class="pretend-bars" aria-hidden="true">${PACES.map((_, i) => `<i style="height:${Math.round(25 + (75 * i) / (PACES.length - 1))}%"></i>`).join('')}</span><span class="pretend-pace"></span></span></div>
<div class="pretend-places">${[0, 1, 2, 3].map((i) => `<button data-pretend="${i}" disabled hidden></button>`).join('')}</div>
<div class="pretend-choice" hidden><button data-pretend="there">Go there</button><button data-pretend="on">Keep going</button></div>
<div class="pretend-rest"><button data-pretend="away">Walk away</button><button data-pretend="stand">Stand still</button>
<select data-pretend="speed" aria-label="Walking speed">${PACES.map(([v, name]) => `<option value="${v}"${v === FIRST_SPEED ? ' selected' : ''}>${name}</option>`).join('')}</select>
<select data-pretend="factor" aria-label="How fast time runs while walking">${TIMES.map((n) => `<option value="${n}">${n}x time</option>`).join('')}</select></div>`;
  strip.addEventListener('click', (ev) => {
    const button = ev.target.closest('button');
    const what = button && button.dataset.pretend;
    arrive(atPlace()); // a button pressed the moment something comes up counts after the stop, not before it
    if (what === 'stand') walker.stand();
    else if (what === 'away') walker.away(ways());
    else if (what === 'on') walker.goOn(turn());
    else if (what === 'there') walker.toward(choosing(), ways(), turn());
    else if (/^\d$/.test(what || '')) walker.toward(Number(what), ways());
    setTime(); show();
  });
  strip.addEventListener('change', (ev) => {
    if (ev.target.dataset.pretend === 'speed') walker.setSpeed(Number(ev.target.value));
    if (ev.target.dataset.pretend === 'factor') fast = Number(ev.target.value);
    setTime(); show();
  });
  // Each button is named for the place it walks to, and changes with the places on screen. One with nothing to walk to is not shown.
  let shown = '';
  const nameThem = () => {
    const pick = choosing() >= 0, names = pick ? walkButtons([]) : walkButtons(ways()), all = [pick, ways().length > 0, ...names].join('|');
    if (all === shown) return;
    shown = all;
    strip.querySelector('.pretend-choice').hidden = !pick;
    strip.querySelector('[data-pretend=away]').textContent = ways().length ? 'Walk away' : 'Walk on';
    names.forEach((name, i) => {
      const b = strip.querySelector(`[data-pretend="${i}"]`);
      const strong = document.createElement('b');
      strong.textContent = name;
      b.replaceChildren(name ? 'Walk to' : '', strong);
      b.disabled = b.hidden = !name;
    });
  };
  // The button in use is filled in, and the bars fill up with the speed. Written only when something changed.
  let drawn = '';
  const showDoing = () => {
    const d = walker.doing, on = inUse(d, ways()), [what, pace] = sayDoing(d, fast, ways().length), all = [on, what, pace, sample].join('|');
    if (all === drawn) return;
    drawn = all;
    strip.querySelector('.pretend-name').textContent = `Simulated walk${sample}`;
    strip.querySelector('.pretend-doing').textContent = what;
    strip.querySelector('.pretend-pace').textContent = pace;
    [...strip.querySelectorAll('.pretend-bars i')].forEach((bar, i) => bar.classList.toggle('on', PACES[i][0] <= d.speed));
    for (const b of strip.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.pretend === on));
  };
  const show = () => { nameThem(); showDoing(); };
  show(); const showing = setInterval(show, TICK_MS);
  document.body.append(strip);
  document.body.classList.add('pretending');

  return {
    stop() { clearInterval(ticking); clearInterval(showing); listeners.clear(); clock.setFactor(1); strip.remove(); document.body.classList.remove('pretending'); },
    isSecureContext: true,
    permissions: undefined,
    geolocation: {
      watchPosition(give) { listeners.set(++id, give); settle(); return id; },
      clearWatch(n) { listeners.delete(n); },
    },
  };
}
