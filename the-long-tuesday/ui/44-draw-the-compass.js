// The compass on a place card: a thin ring with one slab cut out of it at north, and a slim diamond from the center to the ring that points at
// the place. What lies between the two is filled in, always the short way round. Also how far a place is, as the length of a bar.

// How far it is, as the length of a bar: percent of the full one, which is as far as a destination may be. The same scale for every place, so
// two bars can be compared. It shortens faster the nearer you are: a block is about a fifth of it, half a mile about half.
const FULL_BAR = 8000, NEAR = 50;
export const barLength = (meters) => Math.round(1000 * Math.min(1, Math.log(1 + Math.max(0, meters) / NEAR) / Math.log(1 + FULL_BAR / NEAR))) / 10;

const whole = (d) => (((d % 360) + 540) % 360) - 180; // the same direction, from -180 to 180
const RADIUS = 46;
const rim = (d) => { const a = (d * Math.PI) / 180; return `${(50 + RADIUS * Math.sin(a)).toFixed(2)} ${(50 - RADIUS * Math.cos(a)).toFixed(2)}`; };
// The filled part, in degrees clockwise from north.
export const sweepOf = (bearing) => { const b = whole(bearing); return { from: Math.min(0, b), to: Math.max(0, b) }; };
export const wedge = (from, to) => `M50 50L${rim(from)}A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${rim(to)}Z`;
// The diamond is widest close to the center for a place far away, and close to the ring for one you have nearly reached. meters: none for a
// direction with no place at the end, which is widest in the middle.
export const diamond = (meters) => { const y = (meters == null ? 27.5 : 14 + 0.27 * barLength(meters)).toFixed(1); return `M50 4L55.5 ${y}L50 50L44.5 ${y}Z`; };

const round = (d) => `rotate(${d.toFixed(1)} 50 50)`;
// turn: degrees to the place, and north: degrees to north, both as the phone is held.
export function dial(turn, north = 0, meters = null) {
  const b = whole(turn - north), { from, to } = sweepOf(b);
  return `<span class="dial" data-north="${north.toFixed(1)}" data-hand="${b.toFixed(1)}"><svg viewBox="0 0 100 100" aria-hidden="true"><g class="ground" transform="${round(north)}"><path class="sweep" d="${wedge(from, to)}"/><circle class="rim" cx="50" cy="50" r="${RADIUS}"/><path class="north" d="M44.5 0H55.5V8H44.5Z"/><path class="arrow" d="${diamond(meters)}" transform="${round(b)}"/></g></svg></span>`;
}

// Where everything has to get to from where it is drawn now, each the short way round.
export function aimFrom(now, turn, north) {
  const b = turn - north, { from, to } = sweepOf(b);
  const off = 360 * Math.round((now.from + now.to - from - to) / 720); // whole turns, so that the fill moves as little as it can
  return { north: now.north + whole(north - now.north), hand: now.hand + whole(b - now.hand), from: from + off, to: to + off };
}
const EASE_MS = 110; // most of the way there in a quarter of a second, however often it is told to turn
const drawn = new WeakMap(); // what each compass shows, and where it is going

// Turns a compass that is on the page. The needle and the fill glide there together; with reduced motion they are there at once.
export function turnDial(el, turn, north = 0, meters = null, { still = false } = {}) {
  let d = drawn.get(el);
  if (!d) { const hand = Number(el.dataset.hand); d = { now: { north: Number(el.dataset.north), hand, ...sweepOf(hand) }, frame: 0 }; drawn.set(el, d); }
  d.aim = aimFrom(d.now, turn, north);
  el.querySelector('.arrow').setAttribute('d', diamond(meters));
  const draw = () => {
    el.querySelector('.ground').setAttribute('transform', round(d.now.north));
    el.querySelector('.arrow').setAttribute('transform', round(d.now.hand));
    el.querySelector('.sweep').setAttribute('d', wedge(d.now.from, d.now.to));
  };
  if (still) { d.now = d.aim; draw(); return; }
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
