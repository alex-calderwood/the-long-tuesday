// Moving between screens. Going from page to page is a wipe, and going back is the same wipe the other way. Arriving at a scene, and the
// story moving on, take turns: a wipe, boxes that grow and shrink, blinds, a slide.
// Only the game's two tones, no words, under a second, and none of it when the phone asks for reduced motion.
export const KINDS = ['wipe', 'boxes', 'blinds', 'slide'];
export const COVER_MS = 400; // the old screen is covered. The style sheet has the same two numbers, as --cover and --reveal.
export const REVEAL_MS = 460; // the new one is uncovered

export const kindFor = (n) => KINDS[((n % KINDS.length) + KINDS.length) % KINDS.length];

const PARTS = { wipe: 2, boxes: 3, blinds: 6, slide: 0 };
// What is drawn over the screen: shapes only, never text. The slide moves the page itself, so it draws nothing.
export const overlayHtml = (kind) => (PARTS[kind] ? `<div class="mv mv-${kind}" aria-hidden="true">${'<i></i>'.repeat(PARTS[kind])}</div>` : '');

// Every change of screen moves; the same screen drawn again does not.
export const movesBetween = (from, to) => from !== to;
// Where a goal is reached or the story moves on: arriving, going on to the next walk, the ending.
export const storyMoves = (from, to) => from !== to && ((['choose', 'effort'].includes(from) && to === 'found') || (from === 'found' && ['choose', 'effort'].includes(to)) || (from === 'choose' && to === 'sighting') || (from === 'sighting' && ['choose', 'found', 'ended'].includes(to)) || (['found', 'choose', 'effort', 'report'].includes(from) && to === 'ended'));

// dom: { show(kind, back), phase('cover' | 'reveal'), hide() }. The new screen is drawn while the old one is covered.
// painted: resolves once the new screen is on the glass, so drawing a big page does not eat the start of the uncovering.
export async function moveBetween({ dom, render, kind, back = false, reduced, wait, painted = async () => {} }) {
  if (reduced) { render(); return; }
  let drawn = false;
  const draw = () => { if (!drawn) { drawn = true; render(); } };
  try {
    dom.show(kind, back); dom.phase('cover');
    await wait(COVER_MS);
    draw(); await painted(); dom.phase('reveal');
    await wait(REVEAL_MS);
  } finally { draw(); dom.hide(); }
}

// The page's side: the overlay and the classes on the page itself.
export function makeDom(doc, app) {
  let shown = null;
  return {
    show(kind, back = false) {
      doc.body.classList.add('moving');
      if (overlayHtml(kind)) { doc.body.insertAdjacentHTML('beforeend', overlayHtml(kind)); shown = doc.body.lastElementChild; shown.classList.toggle('mv-back', back); }
      this.kind = kind;
    },
    phase(p) {
      if (shown) { shown.classList.remove('cover', 'reveal'); shown.classList.add(p); }
      if (this.kind === 'slide') { app.classList.remove('mv-slide-out', 'mv-slide-in'); app.classList.add(p === 'cover' ? 'mv-slide-out' : 'mv-slide-in'); }
    },
    hide() { if (shown) shown.remove(); shown = null; app.classList.remove('mv-slide-out', 'mv-slide-in'); doc.body.classList.remove('moving'); },
  };
}
