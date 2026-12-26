// Puts /admin on the page and keeps it in step with the game saved in this browser. It only ever reads the game.
import { startGuide } from './45-edit-the-guide.js';
import { chooseSave, viewGame, filterStorylets, STATES } from './30-read-the-game.js';
import { howItWorks } from './35-say-how-it-works.js';
import { landingPicture } from '../ui/45-draw-the-landing.js';
import { gameHtml, countsHtml, colorsOf, arcsHtml, storyletsHtml, storyletHtml, howHtml, kindsHtml, readingHtml, esc } from './40-draw-the-admin.js';
import { fitView, panView, zoomView, tilesFor, drawMap } from './50-draw-the-map.js';
import { WASHINGTON_SQUARE } from './10-pretend-a-walker.js';
import { makeMap } from '../ui/70-load-the-map.js';
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';

const KEYS = ['running-story-game', 'running-story-pretend']; // as in 40-keep-the-session
const AROUND_SPAN = 700; // with no game, the neighborhood shows its places only this close
const $ = (id) => document.getElementById(id);
const tiles = makeMap(undefined, '../map/');
const svg = $('map');
const open = new Set();
let story, colors, view, seen, mapView, moved = false, around = [], data = { streets: [], places: [] };

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const size = () => ({ w: svg.clientWidth || 320, h: svg.clientHeight || 400 });

function drawStorylets() {
  const list = filterStorylets(view.storylets, { state: $('by-state').value, kind: $('by-kind').value, tag: $('by-tag').value });
  $('storylets').innerHTML = storyletsHtml(list, { open, colors });
  $('how-many').textContent = list.length === view.storylets.length ? `${list.length} storylets` : `${list.length} of ${view.storylets.length} storylets`;
}

async function drawStreets() {
  const s = size();
  svg.setAttribute('viewBox', `0 0 ${s.w} ${s.h}`);
  const at = mapView;
  const keys = tilesFor(at, s);
  // A walk outside New York is drawn on live map, unless the view is so wide that it would take many blocks.
  data = await tiles.load(keys, keys.length <= 50 ? view.path.slice(0, 1) : []);
  if (at !== mapView) return;
  around = !view.which && at.span <= AROUND_SPAN * 2 ? data.places.filter((p) => view.storylets.some((x) => x.kinds.includes(p.kind))) : [];
  svg.innerHTML = drawMap(at, s, { streets: data.streets, path: view.path, places: view.places, around });
}

function fit() {
  const points = [...view.path, ...view.places];
  mapView = points.length ? fitView(points, size()) : { ...WASHINGTON_SQUARE, span: AROUND_SPAN };
  moved = false;
  drawStreets();
}

function show() {
  const raw = KEYS.map(read);
  if (seen && raw[0] === seen[0] && raw[1] === seen[1]) return;
  seen = raw;
  const was = view && view.which;
  view = viewGame(chooseSave(raw[0], raw[1]), story);
  colors = colorsOf(view);
  $('now').innerHTML = gameHtml(view);
  $('counts').innerHTML = countsHtml(view);
  $('arcs').innerHTML = arcsHtml(view);
  $('kinds').innerHTML = kindsHtml(view.storylets);
  for (const d of $('arcs').querySelectorAll('details')) d.open = open.has(d.dataset.key);
  drawStorylets();
  $('map-note').textContent = view.which
    ? `Your path, and each place with its storylet. Tap a place. ${view.places.length ? '' : 'No place has one yet.'}`
    : 'No game yet: the blocks around Washington Square. Tap a square to see what its kind of place could hold.';
  if (moved && was === view.which) drawStreets(); else fit();
}

function tap(target) {
  const g = target.closest && target.closest('g[data-place], g[data-around]');
  if (!g) return;
  if (g.dataset.place !== undefined) {
    const p = view.places[g.dataset.place];
    $('tapped').innerHTML = `<p>${esc(p.name)}: ${p.status}.</p>${storyletHtml(view.storylets.find((x) => x.key === p.key), true, true, colors)}`;
  } else {
    const p = around[g.dataset.around];
    $('tapped').innerHTML = `<p>${esc(p.name)}, a place of the kind "${esc(p.kind)}". It could hold:</p><ul>${view.storylets.filter((x) => x.kinds.includes(p.kind)).map((x) => `<li><a href="#s-${esc(x.key)}" data-open="${esc(x.key)}">${esc(x.key)}</a>, ${x.state}: ${esc(x.promise)}</li>`).join('')}</ul>`;
  }
}

// ---- moving the map: drag, two fingers, the wheel or the buttons ----
const pointers = new Map();
let dragged = 0;
const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const move = (next) => { mapView = next; moved = true; drawStreets(); };
const zoom = (factor, x = size().w / 2, y = size().h / 2) => move(zoomView(mapView, size(), factor, x, y));
svg.addEventListener('pointerdown', (e) => { if (!pointers.size) dragged = 0; pointers.set(e.pointerId, local(e)); });
window.addEventListener('pointermove', (e) => {
  const from = pointers.get(e.pointerId);
  if (!from) return;
  const to = local(e);
  const other = [...pointers.entries()].find(([id]) => id !== e.pointerId);
  pointers.set(e.pointerId, to);
  dragged += Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (other) {
    const gap = (p) => Math.hypot(p[0] - other[1][0], p[1] - other[1][1]) || 1;
    zoom(gap(from) / gap(to), other[1][0], other[1][1]);
  } else if (dragged > 6) move(panView(mapView, size(), to[0] - from[0], to[1] - from[1]));
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => pointers.delete(e.pointerId));
svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, ...local(e)); }, { passive: false });
svg.addEventListener('click', (e) => { if (dragged <= 6) tap(e.target); });
svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(e.target); } });
$('closer').addEventListener('click', () => zoom(1 / 1.5));
$('further').addEventListener('click', () => zoom(1.5));
$('fit').addEventListener('click', fit);

// A link to a storylet opens it, whatever the filters were.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-open]');
  if (!a) return;
  e.preventDefault();
  open.add(a.dataset.open);
  for (const id of ['by-state', 'by-tag', 'by-kind']) $(id).value = '';
  drawStorylets();
  document.getElementById(`s-${a.dataset.open}`).scrollIntoView();
});
document.addEventListener('toggle', (e) => {
  const key = e.target.dataset && e.target.dataset.key;
  if (!key || e.target.closest('#tapped')) return;
  if (e.target.open) open.add(key); else open.delete(key);
}, true);
for (const id of ['by-state', 'by-tag', 'by-kind']) $(id).addEventListener('change', drawStorylets);

async function start() {
  try { story = await (await fetch('../story.json')).json(); } catch { $('now').innerHTML = '<p>The writing did not load. Reload the page.</p>'; return; }
  const tags = [...new Set(story.stories.flatMap((s) => [...(s.tags || []), ...s.beats.flatMap((b) => b.tags || [])]))].sort();
  for (const [id, list] of [['by-state', STATES], ['by-tag', tags], ['by-kind', PLACE_KINDS]]) for (const v of list) $(id).add(new Option(v, v));
  document.querySelector('.top').insertAdjacentHTML('beforeend', landingPicture());
  $('how').innerHTML = howHtml(howItWorks(story));
  $('reading').innerHTML = readingHtml();
  startGuide($('guide'));
  show();
  window.addEventListener('storage', show);
  window.addEventListener('resize', () => drawStreets());
  setInterval(show, 2000);
}
start();
