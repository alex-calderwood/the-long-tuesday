// The parts the screens and the page behind the game share, as HTML text. Pure. How they look is in 08-share-the-look.css.
import { dial, barLength } from './44-draw-the-compass.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// One picture for each kind of place, drawn on a 24 by 24 grid in one line weight.
const KIND_PICTURE = {
  green: '<path d="M12 21V12M12 3L5 14H19Z"/>',
  water: '<path d="M3 8Q6 4 9 8T15 8T21 8M3 14Q6 10 9 14T15 14T21 14M3 20Q6 16 9 20T15 20T21 20"/>',
  transit: '<path d="M6 4H18V16H6ZM6 11H18M8 20L10 16M16 20L14 16"/>',
  faith: '<path d="M12 3V9M9 5H15M5 21V14L12 9L19 14V21Z"/>',
  books: '<path d="M12 6Q8 3 3 5V19Q8 17 12 20Q16 17 21 19V5Q16 3 12 6V20"/>',
  civic: '<path d="M3 9L12 3L21 9ZM6 10V18M12 10V18M18 10V18M3 21H21"/>',
  food: '<path d="M4 8H16V15Q16 19 12 19H8Q4 19 4 15ZM16 10H20V14H16M8 5V3M12 5V3"/>',
  square: '<path d="M4 4H20V20H4ZM9 9H15V15H9Z"/>',
  art: '<path d="M3 5H21V19H3ZM6 16L10 10L13 14L15 12L18 16"/>',
  corner: '<path d="M9 3V9H3M15 3V9H21M9 21V15H3M15 21V15H21"/>',
  dest: '<path d="M6 21V4H18L15 8L18 12H6"/>',
  stop: '<circle cx="12" cy="12" r="8" fill="currentColor"/>', // a solid disc, as on the maps, with its number cut out of it
  start: '<circle cx="12" cy="12" r="6"/>', // where a simulated walk starts: the ring that is you on the maps
};
const stopNumber = (n) => `<circle cx="12" cy="12" r="11" fill="currentColor"/><text class="no" x="12" y="12" dy="0.36em" text-anchor="middle" font-size="${n > 9 ? 12 : 15}">${n}</text>`;
export const kindPicture = (kind, n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${kind === 'stop' && n ? stopNumber(n) : KIND_PICTURE[kind] || '<path d="M12 4L20 12L12 20L4 12Z"/>'}</svg>`;
export const kindSign = (kind, n) => `<span class="kind-sign" data-kind="${esc(kind || '')}">${kindPicture(kind, n)}</span>`;

// A drawing in a file has empty room around it, so that all of them can stand side by side. Where one stands alone it is cut down to its lines,
// and can be as big as its space. line: how thick they are.
export function cropToDrawing(svg, line = 4) {
  const b = svg.getBBox();
  if (b.width > 0 && b.height > 0) svg.setAttribute('viewBox', [b.x - line / 2, b.y - line / 2, b.width + line, b.height + line].map((n) => Number(n.toFixed(1))).join(' '));
}

// done of total, as squares. Never more than `most`, so a long one still fits.
export const stepsDone = (done, total, most = 12) => (total > most ? Math.min(most, Math.round((done / total) * most)) : done);
export function steps(done, total, { short = false, id = '', most = 12 } = {}) {
  const n = Math.min(total, most), on = stepsDone(done, total, most);
  return `<span class="steps${short ? ' short' : ''}"${id ? ` id="${id}"` : ''} aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < on ? ' class="done"' : ''}></i>`).join('')}</span>`;
}


// Every button of a screen, in one bar at the bottom of it, above the phone's own edge: the one solid button first, then the quieter choices and
// Back. What is not there is left out, and with nothing there is no bar. It is the last thing on a page.
export const bottomBar = (...parts) => { const inside = parts.filter(Boolean).join(''); return inside ? `<div class="bottom-bar">${inside}</div>` : ''; };

// A place to go to. o: { i, turn, distance, meters, kind, label, name, icon, words, after }.
// What waits there (or else the kind of place) is drawn at the top left, and the compass is at the top right. The headline is between
// them. Under all three, one small line has the place and how far it is, and the bar runs along the bottom. after: for a stop, HTML that takes
// the place of the small line's words.
const whereText = (label, name) => (label === 'Corner' ? `Corner of ${name}` : [label, name].filter(Boolean).join(', '));
export const placeCard = (o) => {
  const going = o.kind === 'dest' || o.meters == null; // "To" a destination, "Toward" something: the headline says it whole
  const headline = o.words || (going ? [o.label, o.name].filter(Boolean).join(' ') : o.name || o.label);
  const said = o.after ? o.after : esc(o.words ? whereText(o.label, o.name) : going ? '' : o.label);
  // A card that shows a drawing has its mark in the small line.
  const where = o.mark && o.words && o.icon ? `${optionMark(o.mark, o.no)} ${said}` : said;
  const num = `<span class="num" id="dist-${o.i}">${esc(o.distance)}</span>`;
  return `<div class="place-card way" data-way="${o.i}"><span class="drawing">${o.words && o.icon ? o.icon : o.mark ? optionMark(o.mark, o.no) : kindSign(o.kind, o.n)}</span><div class="between"><p class="promise">${esc(headline)}</p>${where ? '' : num}</div>${dial(o.turn, o.north)}${where ? `<div class="where"><span>${where}</span>${num}</div>` : ''}${o.meters == null ? '' : `<span class="how-far" aria-hidden="true"><i id="length-${o.i}" style="width:${barLength(o.meters)}%"></i></span>`}</div>`;
};

// The mark of a place you can walk to, the same on the map, the card and the lines: a solid disc for the next stop, a solid square for the
// destination or home, a ringed disc for what waits, each with its number; small and without one for the places after the next. Around 0,0.
export const optionShape = (type, r, no) => `${type === 'dest' || type === 'laterdest' ? `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}"/>` : `<circle r="${type === 'waiting' ? r - 1.5 : r}"/>`}${no ? `<text dy="0.36em" text-anchor="middle" font-size="${r + 3}">${no}</text>` : ''}`;
export const optionMark = (type, no) => `<svg class="mark pin-${type}" viewBox="-16 -16 32 32" role="img" aria-label="Number ${no}">${optionShape(type, 16, no)}</svg>`;

// Which way to go, when there is no place to get to: what the player set out to do, if that is not done, and the way under it.
export const directionCard = ({ turn, north, way, goal = '', icon = '' }) => `<div class="place-card way${goal ? '' : ' plain'}" data-way="loose">${goal ? `<span class="drawing">${icon}</span>` : ''}<div class="between"><p class="promise"${goal ? '' : ' id="dist-loose"'}>${esc(goal || way)}</p>${goal ? `<span class="num" id="dist-loose">${esc(way)}</span>` : ''}</div>${dial(turn, north)}</div>`;

// n: the number of a stop. more: HTML after the words. row: its place in a list that can be sorted.
export const stop = (kind, words, where, { n, more = '', row } = {}) => `<li${row == null ? '' : ` data-i="${row}"`}>${kindSign(kind, n)}${where ? `<span class="at">${esc(where)}</span>` : ''}${esc(words)}${more}</li>`;
export const roadLine = () => '<hr class="road-line">';
// One of a few to pick. level of `of`: how hard it is, as bars.
export const pickOne = ({ name, set, value, checked, title, note, level, of }) => `<label class="pick-one"><input type="radio" name="${esc(name)}" data-set="${esc(set)}" value="${esc(value)}"${checked ? ' checked' : ''}><span class="effort-bars" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i style="height:${Math.round(((i + 1) / of) * 100)}%"${i < level ? ' class="on"' : ''}></i>`).join('')}</span><span class="pick-name">${esc(title)}</span><span class="pick-note">${esc(note)}</span></label>`;

export const badge = (state) => `<span class="badge state" data-is="${esc(state)}">${esc(state)}</span>`;
// ---- tags ----
// The writers' own words for an arc or a storylet. Each tag keeps one color of TAG_COLORS wherever it is shown; two tags share one only
// when there are more tags than colors.
export const TAG_COLORS = 10;
export function tagColors(tags) {
  const colors = new Map(), used = new Set();
  for (const t of [...new Set(tags)].sort()) {
    let c = [...t].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) >>> 0, 7) % TAG_COLORS;
    if (used.size < TAG_COLORS) while (used.has(c)) c = (c + 1) % TAG_COLORS;
    used.add(c); colors.set(t, c);
  }
  return colors;
}
export const tag = (word, colors) => `<span class="tag" data-color="${colors && colors.has(word) ? colors.get(word) : 0}">${esc(word)}</span>`;

// The way back, the same on every screen: a solid block with the arrow pointing left, then the word.
export const backButton = (act) => `<button class="back" data-act="${act}">Back</button>`;
