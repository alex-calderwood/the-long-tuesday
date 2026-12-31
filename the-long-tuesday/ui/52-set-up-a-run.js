// Setting up a run, one thing to a screen: the location, the route, the pace. What each answer leads to. Pure.
import { planTrip } from '../trip/50-lay-out-the-route.js';
export const STEPS = ['stepLocation', 'stepRoute', 'stepPace'];
export const isStep = (screen) => STEPS.includes(screen);

// What has come of asking for the location: null while there is no answer, { shared: true } with a position, or { shared: false, why }.
// A phone often says that it cannot find itself just before it does, so that is no answer yet: it goes on looking.
const NO_ANSWER = ['idle', 'asking', 'unavailable', 'timeout'];
export function locationAnswer(status, hasPosition) {
  if (NO_ANSWER.includes(status)) return null;
  if (status === 'granted') return hasPosition ? { shared: true } : null;
  return { shared: false, why: status };
}

// The trip of the route chosen, and where a simulated walk starts. Without the location the walk is simulated: it starts at the first place,
// else where the last walk ended, else the sample place.
export function planWalk({ shared, places, loop, here, last, sample }) {
  const trip = planTrip({ here, shared, places, loop });
  if (shared) return { trip, start: null };
  const { lat, lon } = places[0] || last || sample;
  return { trip, start: { lat, lon } };
}

const KEYBOARD_LEAST = 150; // pixels: less than this is a toolbar
// How much of the page a keyboard covers. iOS does not shrink the page for it, only what shows of it (visualViewport).
export function keyboardInset({ inner, height, typing, scale = 1 }) {
  const covered = Math.round(inner - height);
  return typing && scale < 1.05 && covered > KEYBOARD_LEAST ? covered : 0;
}
