// Choosing a destination on a map: tap a named place or anywhere else. The map loads around you, then around wherever you drag it to.
import { esc, kindSign, backButton, bottomBar } from './48-draw-the-parts.js';
import { mapBox, fromScreen, firstView } from './49-draw-the-places.js';
import { movingMap } from './57-move-the-places-map.js';
import { distanceMeters, formatDistance } from '../navigation/10-measure-the-ground.js';
import { UNNAMED } from '../engine/76-pick-the-opening.js';
import { whereAmI } from '../navigation/20-read-the-tiles.js';

const tapWords = (going) => `Tap the map to choose ${going ? 'a destination' : 'where to start'}. Drag to move the map.`;
// going: the place tapped is where the walk goes; else it is where a simulated walk starts. What was tapped is named in the bar, over its button.
export const pickMapHtml = (hasPosition = true, going = true) => `<h1>${going ? 'Choose a destination' : 'Choose a start'}</h1>
${hasPosition ? `<p id="spot-note">${tapWords(going)}</p>
${mapBox('spot-map', 'Map to pick a place on')}
<p id="spot-again" hidden><button class="link">Try again</button></p>` : '<p>Finding your location.</p>'}
${bottomBar(hasPosition ? '<div id="spot-picked" aria-live="polite"></div><button class="primary" id="spot-go" data-act="useSpot" disabled>Go here</button>' : '', backButton('backToSetup'))}`;

// The spot tapped, with a name to call it by: its place, its corner, or its street.
export function spotAt(at, place, data) {
  if (place) return { name: place.name, lat: place.lat, lon: place.lon, kind: place.kind };
  const { label } = whereAmI(at, data);
  return { name: label || UNNAMED, lat: at.lat, lon: at.lon, kind: 'dest' };
}
export const spotHtml = (spot, pos) => `<div class="tapped-place">${kindSign(spot.kind)}<span class="place-name">${esc(spot.name)}<small>${formatDistance(distanceMeters(pos, spot))} away</small></span></div>`;

const LOOK_AGAIN = 1200; // meters dragged before the map around the new middle is asked for
// load(lat, lon, onPart): the map there, { streets, corners, places }, and what has come of it so far. onPick(spot) is told what was tapped.
export function showPickMap(app, { pos, load, onPick, going = true }) {
  const svg = app.querySelector('#spot-map');
  if (!svg) return;
  let data = { streets: [], corners: [], places: [] }, asked = null, chosen = null, middle = pos;
  const note = (words) => { const el = app.querySelector('#spot-note'); if (el) el.textContent = words; };
  const again = (on) => { const el = app.querySelector('#spot-again'); if (el) el.hidden = !on; };
  const lookAround = async (at) => {
    if (asked && distanceMeters(asked, at) < LOOK_AGAIN) return;
    const mine = asked = at;
    note('Loading map.');
    again(false);
    const got = await load(at.lat, at.lon, (part) => { if (asked === mine && part.streets.length) { data = part; m.draw(); } }).catch(() => null);
    if (asked !== mine || !svg.isConnected) return;
    if (got && got.streets.length) data = got;
    note(got && got.streets.length ? tapWords(going) : 'The map could not be loaded.');
    if (!got || !got.streets.length) { asked = null; again(true); }
    m.draw();
  };
  const m = movingMap(app, svg, {
    pos, view: { ...firstView([]), across: 1600 },
    shown: () => ({ places: chosen && chosen.kind === 'dest' ? [...data.places, chosen] : data.places, streets: data.streets, chosen }),
    tap: (place, x, y, view, size) => { const at = fromScreen(view, size, pos, x, y); chosen = spotAt(at, place && place !== chosen ? place : null, data); app.querySelector('#spot-picked').innerHTML = spotHtml(chosen, pos); app.querySelector('#spot-go').disabled = false; onPick(chosen); },
    rest: (view, size) => { middle = fromScreen(view, size, pos, size.w / 2, size.h / 2); lookAround(middle); },
  });
  app.querySelector('#spot-again').addEventListener('click', () => lookAround(middle));
  lookAround(pos);
}
