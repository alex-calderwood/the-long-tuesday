// The parts the screens and the page behind the game share, as HTML text. Pure. How they look is in 12-draw-the-parts.css.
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
};
export const kindPicture = (kind) => `<svg viewBox="0 0 24 24" aria-hidden="true">${KIND_PICTURE[kind] || '<path d="M12 4L20 12L12 20L4 12Z"/>'}</svg>`;
export const kindSign = (kind) => `<span class="kind-sign" data-kind="${esc(kind || '')}">${kindPicture(kind)}</span>`;

const ARROW = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 11 L50 34 H39 V51 H25 V34 H14 Z"/></svg>';
const RING = '<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M32 1V8M63 32H58M32 63V58M1 32H6" /><path d="M27 1H37L32 9Z" fill="currentColor" stroke="none"/></svg>';
// turn: degrees to the place. north: degrees to north, both as the phone is held.
export const dial = (turn, north = 0) => `<span class="dial" style="--north:${Math.round(north)}deg">${RING}<span class="arrow" style="--turn:${turn.toFixed(0)}deg">${ARROW}</span></span>`;

// done of total, as squares. Never more than `most`, so a long one still fits.
export const stepsDone = (done, total, most = 12) => (total > most ? Math.min(most, Math.round((done / total) * most)) : done);
export function steps(done, total, { short = false, id = '', most = 12 } = {}) {
  const n = Math.min(total, most), on = stepsDone(done, total, most);
  return `<span class="steps${short ? ' short' : ''}"${id ? ` id="${id}"` : ''} aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < on ? ' class="done"' : ''}></i>`).join('')}</span>`;
}

// How much of the way there is behind you, in tenths. from: how far it was when it was offered.
export const NEARNESS = 10;
export const nearness = (dist, from) => (from > 0 ? Math.max(0, Math.min(NEARNESS, Math.round((1 - dist / from) * NEARNESS))) : 0);

// A place to go to. o: { i, turn, north, distance, kind, label, name, icon, words, near }.
export const placeCard = (o) => `<div class="place-card way" data-way="${o.i}"><span class="way-there">${dial(o.turn, o.north)}</span><div class="about-it"><div class="num" id="dist-${o.i}">${esc(o.distance)}</div><div class="what">${kindSign(o.kind)}<span><b>${esc(o.label)}</b> ${esc(o.name)}</span></div></div>${o.words ? `<div class="waits-here">${o.icon || ''}<span class="promise">${esc(o.words)}</span></div>` : ''}${steps(o.near || 0, NEARNESS, { id: `near-${o.i}` })}</div>`;

export const sign = (over, words, id) => `<div class="sign"><span class="over">${esc(over)}</span><div class="where"${id ? ` id="${id}"` : ''}>${esc(words)}</div></div>`;
export const speech = (who, words) => `<p class="speech">${who ? `<span class="who-says">${esc(who)}</span>` : ''}<span class="said">${esc(words)}</span></p>`;
export const stop = (kind, words, where) => `<li>${kindSign(kind)}${where ? `<span class="at">${esc(where)}</span>` : ''}${esc(words)}</li>`;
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
