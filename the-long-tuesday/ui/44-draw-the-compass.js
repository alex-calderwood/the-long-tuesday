// A place compass and the scale of its distance bar.

// How far it is, as the length of a bar: percent of the full one, which is as far as a destination may be. The same scale for every place, so
// two bars can be compared. It shortens faster the nearer you are: a block is about a fifth of it, half a mile about half.
const FULL_BAR = 8000, NEAR = 50;
export const barLength = (meters) => Math.round(1000 * Math.min(1, Math.log(1 + Math.max(0, meters) / NEAR) / Math.log(1 + FULL_BAR / NEAR))) / 10;

const whole = (d) => (((d % 360) + 540) % 360) - 180; // the same direction, from -180 to 180
const round = (d) => `rotate(${d.toFixed(1)} 50 50)`;
// turn and north are both as the phone is held. The open shaft leaves the north line visible when they align.
export function dial(turn, north = 0) {
  const hand = whole(turn - north);
  return `<span class="dial" data-north="${north.toFixed(1)}" data-hand="${hand.toFixed(1)}"><svg viewBox="0 0 100 100" aria-hidden="true"><g class="ground" transform="${round(north)}"><circle class="rim" cx="50" cy="50" r="46"/><line class="north" x1="50" y1="50" x2="50" y2="4"/><path class="arrow" d="M50 50L46 46V15M50 50L54 46V15M41 20L50 11L59 20" transform="${round(hand)}"/></g></svg></span>`;
}

// The north mark and the arrow each take the short way round.
export function aimFrom(now, turn, north) {
  return { north: now.north + whole(north - now.north), hand: now.hand + whole(turn - north - now.hand) };
}
const EASE_MS = 110; // most of the way there in a quarter of a second, however often it is told to turn
const drawn = new WeakMap(); // what each compass shows, and where it is going

// Turns a compass that is on the page. With reduced motion it is there at once.
export function turnDial(el, turn, north = 0, { still = false } = {}) {
  let d = drawn.get(el);
  if (!d) {
    d = { now: { north: Number(el.dataset.north), hand: Number(el.dataset.hand) }, frame: 0, ground: el.querySelector('.ground'), arrow: el.querySelector('.arrow') };
    drawn.set(el, d);
  }
  d.aim = aimFrom(d.now, turn, north);
  const draw = () => {
    d.ground.setAttribute('transform', round(d.now.north));
    d.arrow.setAttribute('transform', round(d.now.hand));
  };
  if (still) {
    if (d.frame) cancelAnimationFrame(d.frame);
    d.frame = 0;
    d.now = d.aim;
    draw();
    return;
  }
  if (d.frame) return;
  let last = null;
  const step = (t) => {
    const part = last === null ? 0.1 : 1 - Math.exp(-(t - last) / EASE_MS);
    last = t;
    let left = 0;
    d.now = Object.fromEntries(Object.entries(d.aim).map(([k, to]) => { const gap = to - d.now[k]; left = Math.max(left, Math.abs(gap)); return [k, d.now[k] + gap * part]; }));
    if (left < 0.2) d.now = d.aim;
    draw();
    d.frame = left < 0.2 || !el.isConnected ? 0 : requestAnimationFrame(step);
  };
  d.frame = requestAnimationFrame(step);
}
