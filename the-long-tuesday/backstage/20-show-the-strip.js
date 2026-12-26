// The test walk, in the real game (?pretend=1): the pretend walker stands in for the phone's location, and a strip
// at the bottom says where to walk. Loaded only in that mode.
import { makeWalker, makeClock, SPEEDS } from './10-pretend-a-walker.js';

const TICK_MS = 250;

// What the three buttons walk to: the name of each place on screen, or nothing.
export const walkButtons = (ways) => [0, 1, 2].map((i) => (ways[i] ? ways[i].name : ''));

// The walker stops when the game says a place has been reached, and stays until a button is pressed. Only the moment of arriving
// counts, so a button pressed while the scene is still on screen walks on.
export function stopOnArrival(walker) {
  let was = false;
  return (atPlace) => { if (atPlace && !was) walker.stand(); was = atPlace; };
}

// ways: the places on screen now. atPlace: whether the game is telling the scene of a place. Returns what watchSpeed wants in place of the browser.
export function startPretend(ways, atPlace = () => false) {
  const realNow = Date.now.bind(Date);
  const clock = makeClock(realNow);
  Date.now = () => Math.round(clock.now()); // every timer in the game reads this clock
  const walker = makeWalker();
  const listeners = new Map();
  const arrive = stopOnArrival(walker);
  let id = 0, last = clock.now(), fast = 1;
  // Time runs fast only while walking, so a scene stays up as long as it would on a real walk.
  const setTime = () => { const f = walker.walking ? fast : 1; if (clock.factor !== f) clock.setFactor(f); };
  setInterval(() => {
    arrive(atPlace());
    setTime();
    const now = clock.now();
    const coords = walker.tick(Math.min(5, (now - last) / 1000));
    last = now;
    for (const give of listeners.values()) give({ coords, timestamp: now });
  }, TICK_MS);

  const strip = document.createElement('div');
  strip.id = 'pretend';
  strip.innerHTML = `<div class="pretend-title">Simulated walk</div>
<div class="pretend-places">${[0, 1, 2].map((i) => `<button data-pretend="${i}" disabled></button>`).join('')}</div>
<div class="pretend-rest"><button data-pretend="away">Walk away</button><button data-pretend="stand">Stand still</button>
<select data-pretend="speed" aria-label="Walking speed">${SPEEDS.map((s) => `<option value="${s}">${s} m/s</option>`).join('')}</select>
<select data-pretend="factor" aria-label="How fast time runs while walking"><option value="1">1x time</option><option value="10">10x time</option></select></div>`;
  strip.addEventListener('click', (ev) => {
    const button = ev.target.closest('button');
    const what = button && button.dataset.pretend;
    if (what === 'stand') walker.stand();
    else if (what === 'away') walker.away(ways());
    else if (/^\d$/.test(what || '')) walker.toward(Number(what), ways());
    setTime();
  });
  strip.addEventListener('change', (ev) => {
    if (ev.target.dataset.pretend === 'speed') walker.setSpeed(Number(ev.target.value));
    if (ev.target.dataset.pretend === 'factor') fast = Number(ev.target.value);
    setTime();
  });
  // Each button is named for the place it walks to, and changes with the places on screen.
  let shown = '';
  const nameThem = () => {
    const names = walkButtons(ways());
    if (names.join('|') === shown) return;
    shown = names.join('|');
    names.forEach((name, i) => {
      const b = strip.querySelector(`[data-pretend="${i}"]`);
      const strong = document.createElement('b');
      strong.textContent = name || 'No place yet';
      b.replaceChildren(name ? 'Walk to' : '', strong);
      b.disabled = !name;
    });
  };
  nameThem(); setInterval(nameThem, TICK_MS);
  document.body.append(strip);
  document.body.classList.add('pretending');

  return {
    isSecureContext: true,
    permissions: undefined,
    geolocation: {
      watchPosition(give) { listeners.set(++id, give); return id; },
      clearWatch(n) { listeners.delete(n); },
    },
  };
}
