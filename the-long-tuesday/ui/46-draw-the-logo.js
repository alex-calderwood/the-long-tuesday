// The name on the opening page, drawn: square letters cut from solid slabs, with narrow cuts like the ones in the picture's shoes, and an o in "Long" as long as the line allows. Pure.
import { GAME_NAME } from './05-name-the-game.js';

const T = 16, X = 58, CAP = 78, TAIL = 21; // stroke, height of a small letter, of a capital, and what hangs under the line
const t = T / 2, xt = -X + t, mid = -X / 2, bot = -t, desc = TAIL - t; // the middles of the strokes, up from the line
const LETTERS = {
  T: (w) => `M0 ${-CAP + t}H${w}M${w / 2} ${-CAP}V0`,
  L: (w) => `M${t} ${-CAP}V${bot}H${w}`,
  h: (w) => `M${t} ${-CAP}V0M${t} ${xt}H${w - t}V0`,
  e: (w) => `M${t} ${mid}H${w - t}V${xt}H${t}V${bot}H${w}`,
  o: (w) => `M${t} ${xt}H${w - t}V${bot}H${t}Z`,
  n: (w) => `M${t} 0V${xt}H${w - t}V0`,
  g: (w) => `M${w - t} ${bot}H${t}V${xt}H${w - t}V${desc}H0`,
  u: (w) => `M${t} ${-X}V${bot}H${w - t}M${w - t} ${-X}V0`,
  s: (w) => `M${w} ${xt}H${t}V${mid}H${w - t}V${bot}H0`,
  d: (w) => `M${w - t} ${-CAP}V0M${w - t} ${xt}H${t}V${bot}H${w - t}`,
  a: (w) => `M0 ${xt}H${w - t}V0M${w - t} ${mid}H${t}V${bot}H${w - t}`,
  y: (w) => `M${t} ${-X}V${bot}H${w - t}M${w - t} ${-X}V${desc}H0`,
};
const GAP = 5, WIDE = 44; // between letters, and an ordinary letter
const FULL = 7 * WIDE + 6 * GAP;

// One word on its line. long: the letter that takes up what is left of the width.
function word(letters, y, { long = -1, scale = 1 } = {}) {
  const spare = FULL - letters.length * WIDE - (letters.length - 1) * GAP;
  let x = 0;
  const drawn = [...letters].map((c, i) => { const w = WIDE + (i === long ? spare : 0), at = x; x += w + GAP; return `<path transform="translate(${at} 0)" d="${LETTERS[c](w)}"/>`; }).join('');
  return `<g transform="translate(0 ${y})${scale === 1 ? '' : ` scale(${scale})`}">${drawn}</g>`;
}

export const logo = () => `<svg class="logo" viewBox="0 0 ${FULL} 230" preserveAspectRatio="xMinYMid" role="img" aria-label="${GAME_NAME}" fill="none" stroke="currentColor" stroke-width="${T}" stroke-linejoin="miter">${word('The', 39, { scale: 0.5 })}${word('Long', 125, { long: 1 })}${word('Tuesday', 209)}</svg>`;
