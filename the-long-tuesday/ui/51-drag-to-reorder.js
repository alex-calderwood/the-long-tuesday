// Dragging a row of a list to another place in it, by its handle: the row moves with the finger, the others make room, and it drops on release.
// The handle also takes the up and down arrow keys. A list is ol[data-sort] with li[data-i] rows, each with a button[data-drag].
export const moveItem = (list, from, to) => { const out = [...list]; out.splice(to, 0, ...out.splice(from, 1)); return out; };
// rows: [{ top, height }] as they stood. dy: how far the row `from` has been moved. Going down it has passed a row when its bottom edge is below
// that row's middle, going up when its top edge is above it: so a row stopped at either end of the list is last or first.
export function dropAt(rows, from, dy) {
  const top = rows[from].top + dy, bottom = top + rows[from].height;
  return rows.filter((r, i) => (i < from ? top >= r.top + r.height / 2 : i > from && bottom > r.top + r.height / 2)).length;
}
export const shifts = (rows, from, to) => rows.map((_, i) => (i > from && i <= to ? -rows[from].height : i < from && i >= to ? rows[from].height : 0));

const EDGE = 56, STEP = 9; // pixels: how near an edge the list scrolls, and how much each frame

// move(from, to): the list is to be changed and drawn again. hold(on): nothing else may draw the page while a row is held.
export function makeDraggable(app, { move, hold, doc = document }) {
  let held = null;
  const said = doc.createElement('p');
  said.className = 'for-reader';
  said.setAttribute('aria-live', 'polite');
  doc.body.append(said);
  const tell = (i) => {
    const handle = app.querySelector(`[data-drag="${i}"]`);
    if (!handle) return;
    handle.focus({ preventScroll: false });
    said.textContent = handle.getAttribute('aria-label').replace(/^Move (.*), (\d+ of \d+)\..*$/, '$1, $2');
  };
  // What scrolls: the list's own part of the page while the keyboard is up, else the page.
  const scroller = (row) => (doc.body.classList.contains('keyboard') && row.closest('.find')) || doc.scrollingElement;
  const follow = () => {
    const { from, rows, items, box } = held;
    const first = rows[0], end = rows.at(-1);
    const dy = Math.max(first.top - rows[from].top, Math.min(end.top + end.height - rows[from].top - rows[from].height, held.y - held.y0 + box.scrollTop - held.scroll0));
    held.to = dropAt(rows, from, dy);
    const by = shifts(rows, from, held.to);
    items.forEach((li, i) => { li.style.transform = `translateY(${i === from ? dy : by[i]}px)`; });
  };
  const scroll = () => {
    if (!held) return;
    const { box, y } = held;
    const page = box === doc.scrollingElement, rect = page ? null : box.getBoundingClientRect(), bar = app.querySelector('.bottom-bar');
    const top = page ? 0 : rect.top, bottom = page ? (bar ? bar.getBoundingClientRect().top : innerHeight) : rect.bottom;
    const way = y < top + EDGE ? -STEP : y > bottom - EDGE ? STEP : 0;
    if (way) { const was = box.scrollTop; box.scrollTop += way; if (box.scrollTop !== was) follow(); }
    held.frame = requestAnimationFrame(scroll);
  };
  const end = (drop) => {
    if (!held) return;
    const { from, to, items, frame, list } = held;
    held = null;
    cancelAnimationFrame(frame);
    list.classList.remove('sorting');
    items.forEach((li) => { li.style.transform = ''; li.classList.remove('held'); });
    hold(false);
    if (drop && to !== from) { move(from, to); tell(to); }
  };
  app.addEventListener('pointerdown', (ev) => {
    const handle = ev.target.closest('[data-drag]');
    if (!handle || held || ev.button > 0) return;
    ev.preventDefault();
    const list = handle.closest('ol'), items = [...list.querySelectorAll('li[data-i]')], row = handle.closest('li'), from = items.indexOf(row), box = scroller(row);
    const rows = items.map((li) => { const r = li.getBoundingClientRect(); return { top: r.top, height: r.height }; });
    try { handle.setPointerCapture(ev.pointerId); } catch { /* fine */ }
    held = { id: ev.pointerId, from, to: from, items, list, rows, box, y0: ev.clientY, y: ev.clientY, scroll0: box.scrollTop };
    hold(true);
    list.classList.add('sorting');
    row.classList.add('held');
    held.frame = requestAnimationFrame(scroll);
  });
  app.addEventListener('pointermove', (ev) => { if (held && ev.pointerId === held.id) { held.y = ev.clientY; follow(); } });
  app.addEventListener('pointerup', (ev) => { if (held && ev.pointerId === held.id) { held.y = ev.clientY; follow(); end(true); } });
  for (const type of ['pointercancel', 'lostpointercapture']) app.addEventListener(type, (ev) => { if (held && ev.pointerId === held.id) end(false); });
  app.addEventListener('keydown', (ev) => {
    const handle = ev.target.closest('[data-drag]'), by = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
    if (!handle || !by) return;
    ev.preventDefault();
    const from = Number(handle.dataset.drag), to = from + by;
    if (to < 0 || to >= handle.closest('ol').querySelectorAll('li[data-i]').length) return;
    move(from, to);
    tell(to);
  });
}
