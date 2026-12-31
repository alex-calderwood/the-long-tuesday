// The walk to a place, as plain state. Feed it each reading from the phone; it says what changed and what to say.
// Nothing here touches the phone, the page or the network, so a whole walk can be tested in Node.
import { distanceMeters, bearingDegrees, speedBetween } from './10-measure-the-ground.js';
import { hasArrived } from './30-pick-the-targets.js';
import { newLeg, addSample, legLevel } from './40-judge-the-leg.js';
import { milestoneCrossed, sayMilestone } from './50-say-it-short.js';

// phase: 'finding' (waiting for the first reading), 'ready' (options on screen), 'nowhere' (no map here, or no location)
export const newNav = () => ({ phase: 'finding', pos: null, speed: null, heading: null, headingFrom: null, options: [], loose: null, leg: newLeg(), why: null });

// The compass wins. A heading taken from the direction you are walking is used only when there is no compass.
export function withHeading(nav, degrees, from) {
  if (typeof degrees !== 'number' || Number.isNaN(degrees)) return nav;
  if (from === 'gps' && nav.headingFrom === 'compass') return nav;
  return { ...nav, heading: ((degrees % 360) + 360) % 360, headingFrom: from };
}

const live = (o, pos) => ({ ...o, dist: distanceMeters(pos, o), bearing: bearingDegrees(pos, o) });

export function withOptions(nav, options) {
  return { ...nav, phase: 'ready', options: nav.pos ? options.map((o) => { const l = live(o, nav.pos); return { ...l, from: l.dist }; }) : options, // from: how far it was when offered
    leg: newLeg(), why: null };
}
// The same walk with other ways on the screen: the pace so far is kept, and so is how far each was when it came up.
export function withWays(nav, options) {
  return { ...nav, phase: 'ready', why: null, options: options.map((o) => { const l = live(o, nav.pos), was = nav.options.find((x) => x.thing === o.thing); return { ...l, from: was ? was.from : l.dist }; }) };
}
export const withNowhere = (nav, why) => ({ ...nav, phase: 'nowhere', options: [], why });

// A reading { lat, lon, t, accuracy, speed, heading } from the phone. Returns { nav, say, about, arrived }.
// hush(option, meters): true when the distance to that place is not to be said. about: the way that `say` is about.
export function step(nav, fix, { pace, hush = () => false }) {
  const prev = nav.pos;
  const pos = { lat: fix.lat, lon: fix.lon, t: fix.t, accuracy: fix.accuracy };
  // The phone's own speed when it has one, else the distance between readings over their time.
  const speed = typeof fix.speed === 'number' ? fix.speed : prev ? speedBetween(prev, pos) : null;
  const seconds = prev ? (pos.t - prev.t) / 1000 : 0;
  let next = { ...nav, pos, speed };
  if (nav.phase === 'ready') next.leg = addSample(nav.leg, seconds, speed, pace);
  if (typeof fix.heading === 'number' && speed > 1) next = withHeading(next, fix.heading, 'gps');
  else if (prev && speed > 1 && distanceMeters(prev, pos) > 3) next = withHeading(next, bearingDegrees(prev, pos), 'gps');

  const say = [];
  let about = null;
  let arrived = null;
  if (next.phase === 'ready') {
    next.options = nav.options.map((o) => live(o, pos));
    arrived = next.options.find((o) => o.kind !== 'stop' && hasArrived(pos, o, fix.accuracy)) || null; // a stop is counted by the trip
    if (!arrived) {
      for (let i = 0; i < next.options.length; i++) {
        const m = milestoneCrossed(nav.options[i].dist ?? Infinity, next.options[i].dist);
        if (!m || say.length || hush(next.options[i], m)) continue;
        say.push(sayMilestone(next.options[i], next.options[i].dist));
        about = next.options[i].thing;
      }
    }
  }
  return { nav: next, say, about, arrived, level: arrived ? legLevel(next.leg) : null };
}

