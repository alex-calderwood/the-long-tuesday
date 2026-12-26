// Choosing a destination on a map: tap a named place or any spot. The map loads around you, then around wherever you drag it to.
import { esc, kindSign } from './48-draw-the-parts.js';
import { mapBox, fromScreen, firstView } from './49-draw-the-places.js';
import { movingMap } from './57-move-the-places-map.js';
import { distanceMeters, formatDistance } from '../navigation/10-measure-the-ground.js';
import { whereAmI } from '../navigation/20-read-the-tiles.js';

export const pickMapHtml = (hasPosition = true) => `<h1>Pick a spot</h1>
${hasPosition ? `<p id="spot-note">Tap a place or a street. Drag to see farther.</p>
${mapBox('spot-map', 'Map to pick a destination on')}
<div id="spot-picked" aria-live="polite"></div>` : '<p>Finding where you are.</p>'}
<div class="row"><button data-act="backToSetup">Back</button></div>`;

// The spot tapped, with a name to call it by: its place, its corner, or its street.
export function spotAt(at, place, data) {
  if (place) return { name: place.name, lat: place.lat, lon: place.lon, kind: place.kind };
  const { label } = whereAmI(at, data);
  return { name: label || 'the spot you picked', lat: at.lat, lon: at.lon, kind: 'dest' };
}
export const spotHtml = (spot, pos) => `<div class="tapped-place">${kindSign(spot.kind)}<span class="place-name">${esc(spot.name)}<small>${formatDistance(distanceMeters(pos, spot))} away in a straight line</small></span><button class="primary" data-act="useSpot">Go here</button></div>`;

const LOOK_AGAIN = 1200; // meters dragged before the map around the new middle is asked for
// load(lat, lon): the map there, { streets, corners, places }. onPick(spot) is told what was tapped.
export function showPickMap(app, { pos, load, onPick }) {
  const svg = app.querySelector('#spot-map');
  if (!svg) return;
  let data = { streets: [], corners: [], places: [] }, asked = null, chosen = null;
  const note = (words) => { const el = app.querySelector('#spot-note'); if (el) el.textContent = words; };
  const lookAround = async (at) => {
    if (asked && distanceMeters(asked, at) < LOOK_AGAIN) return;
    const mine = asked = at;
    note('Loading the map. You can already tap a spot.');
    const got = await load(at.lat, at.lon).catch(() => null);
    if (asked !== mine || !svg.isConnected) return;
    if (got && got.streets.length) data = got;
    note(got && got.streets.length ? 'Tap a place or a street. Drag to see farther.' : 'The map did not load. You can still tap a spot.');
    if (!got || !got.streets.length) asked = null;
    m.draw();
  };
  const m = movingMap(app, svg, {
    pos, view: { ...firstView([]), across: 1600 },
    shown: () => ({ places: chosen && chosen.kind === 'dest' ? [...data.places, chosen] : data.places, streets: data.streets, chosen }),
    tap: (place, x, y, view, size) => { const at = fromScreen(view, size, pos, x, y); chosen = spotAt(at, place && place !== chosen ? place : null, data); app.querySelector('#spot-picked').innerHTML = spotHtml(chosen, pos); onPick(chosen); },
    rest: (view, size) => lookAround(fromScreen(view, size, pos, size.w / 2, size.h / 2)),
  });
  lookAround(pos);
}
