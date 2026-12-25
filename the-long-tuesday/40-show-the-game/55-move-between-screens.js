// Moving between screens when a goal is reached and the story moves on: a wipe, boxes that grow and shrink, blinds, a slide.
// Only the game's two tones, no words, under a second, and none of it when the phone asks for reduced motion.
export const KINDS = ['wipe', 'boxes', 'blinds', 'slide'];
export const COVER_MS = 260; // the old screen is covered
export const REVEAL_MS = 300; // the new one is uncovered

export const kindFor = (n) => KINDS[((n % KINDS.length) + KINDS.length) % KINDS.length];

const PARTS = { wipe: 2, boxes: 3, blinds: 6, slide: 0 };
// What is drawn over the screen: shapes only, never text. The slide moves the page itself, so it draws nothing.
export const overlayHtml = (kind) => (PARTS[kind] ? `<div class="mv mv-${kind}" aria-hidden="true">${'<i></i>'.repeat(PARTS[kind])}</div>` : '');

// Where a goal is reached or the story moves on: arriving, going on to the next walk, the ending. Never setup, never What I have.
export const movesBetween = (from, to) => from !== to && ((['choose', 'effort'].includes(from) && to === 'found') || (from === 'found' && ['choose', 'effort'].includes(to)) || (['found', 'choose', 'effort', 'report'].includes(from) && to === 'ended'));

// dom: { show(kind), phase('cover' | 'reveal'), hide() }. The new screen is drawn while the old one is covered.
export async function moveBetween({ dom, render, kind, reduced, wait }) {
  if (reduced) { render(); return; }
  let drawn = false;
  const draw = () => { if (!drawn) { drawn = true; render(); } };
  try {
    dom.show(kind); dom.phase('cover');
    await wait(COVER_MS);
    draw(); dom.phase('reveal');
    await wait(REVEAL_MS);
  } finally { draw(); dom.hide(); }
}

// The page's side: the overlay and the classes on the page itself.
export function makeDom(doc, app) {
  let shown = null;
  return {
    show(kind) { doc.body.classList.add('moving'); if (overlayHtml(kind)) { doc.body.insertAdjacentHTML('beforeend', overlayHtml(kind)); shown = doc.body.lastElementChild; } this.kind = kind; },
    phase(p) {
      if (shown) { shown.classList.remove('cover', 'reveal'); shown.classList.add(p); }
      if (this.kind === 'slide') { app.classList.remove('mv-slide-out', 'mv-slide-in'); app.classList.add(p === 'cover' ? 'mv-slide-out' : 'mv-slide-in'); }
    },
    hide() { if (shown) shown.remove(); shown = null; app.classList.remove('mv-slide-out', 'mv-slide-in'); doc.body.classList.remove('moving'); },
  };
}
