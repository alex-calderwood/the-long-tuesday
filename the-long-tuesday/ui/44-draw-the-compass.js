// A place compass and the scale of its distance bar.

// How far it is, as the length of a bar: percent of the full one, which is as far as a destination may be. The same scale for every place, so
// two bars can be compared. It shortens faster the nearer you are: a block is about a fifth of it, half a mile about half.
const FULL_BAR = 8000, NEAR = 50;
export const barLength = (meters) => Math.round(1000 * Math.min(1, Math.log(1 + Math.max(0, meters) / NEAR) / Math.log(1 + FULL_BAR / NEAR))) / 10;

export const whole = (d) => (((d % 360) + 540) % 360) - 180; // the same direction, from -180 to 180
const round = (d) => `rotate(${d.toFixed(1)} 50 50)`;
// Where the N goes: round the outside of the ring, at north as the phone is held. It is placed, never turned, so it stays upright.
const N_OUT = 44.5;
export const northAt = (north) => [50 + N_OUT * Math.sin((north * Math.PI) / 180), 50 - N_OUT * Math.cos((north * Math.PI) / 180)];
// One plain arrow, a shaft and a head in one solid shape, drawn pointing ahead.
const ARROW = 'M45.5 66V43H36L50 20L64 43H54.5V66Z';
// turn: the way to go, and north, both as the phone is held.
export function dial(turn, north = 0) {
  const [x, y] = northAt(north).map((n) => n.toFixed(1));
  return `<span class="dial" data-north="${north.toFixed(1)}" data-turn="${whole(turn).toFixed(1)}"><svg viewBox="6 6 88 88" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="32"/><path class="arrow" d="${ARROW}" transform="${round(whole(turn))}"/><text class="north-mark" x="${x}" y="${y}" text-anchor="middle" dy="0.36em">N</text></svg></span>`;
}

// The N and the arrow each take the short way round.
export function aimFrom(now, turn, north) {
  return { north: now.north + whole(north - now.north), turn: now.turn + whole(turn - now.turn) };
}

const EASE_MS = 110; // most of the way there in a quarter of a second, however often it is told to turn
// Numbers that glide to where they are told, drawn once a frame. The compass and the walking map both move by this, so they move as one.
// angles: the ones in degrees, which take the short way round. still: there at once, as with reduced motion.
export function makeGlide(first, draw, { angles = [], alive = () => true } = {}) {
  let now = { ...first }, aim = { ...first }, frame = 0, last = null;
  const step = (t) => {
    const part = last === null ? 0.1 : 1 - Math.exp(-(t - last) / EASE_MS);
    last = t;
    let left = 0;
    now = Object.fromEntries(Object.entries(aim).map(([k, to]) => { const gap = to - now[k]; left = Math.max(left, Math.abs(gap)); return [k, now[k] + gap * part]; }));
    if (left < 0.2) now = { ...aim };
    draw(now);
    frame = left < 0.2 || !alive() ? 0 : requestAnimationFrame(step);
  };
  return {
    get now() { return now; },
    to(target, { still = false } = {}) {
      aim = Object.fromEntries(Object.entries(target).map(([k, to]) => [k, angles.includes(k) ? now[k] + whole(to - now[k]) : to]));
      if (still) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        now = { ...aim };
        draw(now);
        return;
      }
      if (frame) return;
      last = null;
      frame = requestAnimationFrame(step);
    },
    // Counts from somewhere else now, without moving anything on the screen.
    shift(key, by) { now = { ...now, [key]: now[key] + by }; aim = { ...aim, [key]: aim[key] + by }; },
  };
}

const drawn = new WeakMap(); // the glide of each compass on the page

// Turns a compass that is on the page. With reduced motion it is there at once.
export function turnDial(el, turn, north = 0, { still = false } = {}) {
  let glide = drawn.get(el);
  if (!glide) {
    const mark = el.querySelector('.north-mark'), arrow = el.querySelector('.arrow');
    glide = makeGlide({ north: Number(el.dataset.north), turn: Number(el.dataset.turn) }, (now) => {
      const [x, y] = northAt(now.north);
      mark.setAttribute('x', x.toFixed(1)); mark.setAttribute('y', y.toFixed(1));
      arrow.setAttribute('transform', round(now.turn));
    }, { angles: ['north', 'turn'], alive: () => el.isConnected });
    drawn.set(el, glide);
  }
  glide.to({ north, turn }, { still });
}
