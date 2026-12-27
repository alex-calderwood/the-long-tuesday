// What the player does about a Sighting, read from how they walk. There is no button, and time never decides. Feed it each reading:
//   'toward'  they have turned and are walking to it;
//   'passed'  they have kept going, past the corner where they would have turned;
//   'left'    they had turned toward it, and have gone well away from it again.
// 'late' comes with 'toward' when they were already past the corner: they went back for it. Plain state, no phone, no page.
import { distanceMeters, bearingDegrees, angleBetween } from './10-measure-the-ground.js';
import { MAX_ACCURACY } from './70-move-on.js';

const STEP_METERS = 12; // long enough to say which way somebody is going, whatever the phone's own doubt
const TOWARD = 30; // degrees between the way they are going and the street that leads there, or the place
// How far sideways, toward the place, they have gone from the line they were on. A phone wrong by a few meters makes a straight walk look like a
// turn for a moment, so a turn needs some of this too; and with half the way across done, nothing else is needed.
const SOME_ACROSS = 14, EARLY_ACROSS = 30, MOST_ACROSS = 0.45, LEAST_ACROSS = 20;
// EARLY_ACROSS: well before the corner, where nobody would turn yet, it takes more.
const off = (d, course, bearing) => d * Math.sin((angleBetween(course, bearing) * Math.PI) / 180);
const AT_CORNER = 25; // meters: they have come to the corner
const PAST_CORNER = 30; // meters from it again without having turned: they have kept going
const WENT_BY = 22; // meters straight on after it: whoever turns now has come back

// sighting: { lat, lon, side, chosen, course, angle, from, turn }: course, angle and from (meters) are as they were when it came up. turn: { lat,
// lon, bearing }, the corner and the way the street leads there. left: how far off a place turned toward may get.
export function watchSighting(state, fix, sighting, { left = 150 } = {}) {
  if (fix.accuracy > MAX_ACCURACY) return { state, happened: null };
  const d = distanceMeters(fix, sighting), { turn } = sighting;
  const w = { ...(state || { last: { lat: fix.lat, lon: fix.lon }, nearest: d, corner: Infinity, toward: 0, fell: false }) };
  w.nearest = Math.min(w.nearest, d);
  const say = (happened, more = {}) => ({ state: w, happened, ...more });
  if (sighting.chosen) return say(d >= w.nearest + left ? 'left' : null);
  const toCorner = distanceMeters(fix, turn);
  w.corner = Math.min(w.corner, toCorner);
  const beyond = toCorner - w.corner;
  if (w.corner <= AT_CORNER && toCorner * Math.cos((angleBetween(sighting.course, bearingDegrees(turn, fix)) * Math.PI) / 180) >= WENT_BY) w.fell = true;
  if (distanceMeters(w.last, fix) >= STEP_METERS) {
    const going = bearingDegrees(w.last, fix), place = bearingDegrees(fix, sighting);
    w.last = { lat: fix.lat, lon: fix.lon };
    // Into the street that leads there, or straight at the place, when that is not simply the way they were going.
    const turned = angleBetween(going, turn.bearing) <= TOWARD || (angleBetween(going, place) <= TOWARD && angleBetween(sighting.course, place) > TOWARD);
    w.toward = turned ? w.toward + 1 : 0;
  }
  const wide = sighting.from * Math.sin((sighting.angle * Math.PI) / 180), across = wide - off(d, sighting.course, bearingDegrees(fix, sighting));
  if ((w.toward >= 2 && across >= (w.corner <= AT_CORNER ? SOME_ACROSS : EARLY_ACROSS)) || (w.corner <= AT_CORNER && across >= Math.max(LEAST_ACROSS, wide * MOST_ACROSS))) return say('toward', { late: w.fell });
  // In the street that leads there, whatever the phone says of the last few steps: nearer to its direction than to straight on, also at a fork.
  const onTheirWay = angleBetween(bearingDegrees(turn, fix), turn.bearing) <= Math.min(45, angleBetween(sighting.course, turn.bearing) / 2);
  return say(!w.toward && !onTheirWay && beyond >= Math.max(PAST_CORNER, (fix.accuracy || 0) + 18) ? 'passed' : null);
}
