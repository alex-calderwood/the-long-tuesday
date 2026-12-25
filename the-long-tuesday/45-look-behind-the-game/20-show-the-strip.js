// The test walk, in the real game (?pretend=1): the pretend walker stands in for the phone's location, and a strip
// at the bottom says where to walk. Loaded only in that mode.
import { makeWalker, makeClock, SPEEDS } from './10-pretend-a-walker.js';

const TICK_MS = 250;

// ways: the places on screen now. Returns what watchSpeed wants in place of the browser.
export function startPretend(ways) {
  const realNow = Date.now.bind(Date);
  const clock = makeClock(realNow);
  Date.now = () => Math.round(clock.now()); // every timer in the game reads this clock
  const walker = makeWalker();
  const listeners = new Map();
  let id = 0, last = clock.now();
  setInterval(() => {
    const now = clock.now();
    const coords = walker.tick(Math.min(5, (now - last) / 1000));
    last = now;
    for (const give of listeners.values()) give({ coords, timestamp: now });
  }, TICK_MS);

  const strip = document.createElement('div');
  strip.id = 'pretend';
  strip.innerHTML = `${[0, 1, 2].map((i) => `<button data-pretend="${i}">Way ${i + 1}</button>`).join('')}
<button data-pretend="away">Away</button><button data-pretend="stand">Stand still</button>
<select data-pretend="speed" aria-label="Walking speed">${SPEEDS.map((s) => `<option value="${s}">${s} m/s</option>`).join('')}</select>
<select data-pretend="factor" aria-label="How fast time runs"><option value="1">1x time</option><option value="10">10x time</option></select>`;
  strip.addEventListener('click', (ev) => {
    const what = ev.target.dataset.pretend;
    if (what === 'stand') walker.stand();
    else if (what === 'away') walker.away(ways());
    else if (/^\d$/.test(what || '')) walker.toward(Number(what), ways());
  });
  strip.addEventListener('change', (ev) => {
    if (ev.target.dataset.pretend === 'speed') walker.setSpeed(Number(ev.target.value));
    if (ev.target.dataset.pretend === 'factor') clock.setFactor(Number(ev.target.value));
  });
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
