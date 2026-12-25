// The trip as plain state: where to, by when, and what this walk has measured (legs, stops, slack at each leg).
// Each reading checks the ways on screen; nothing here touches the phone, so a whole walk can be tested in Node.
import { walkPace, stopSeconds, slackSeconds, detourCost, possible, secondsLate, margin } from './30-budget-the-time.js';
import { DEST } from './40-bend-the-route.js';
import { sayLate, sayStraight } from './60-say-the-time.js';

export const HOLD_SECONDS = 10; // two readings at least this far apart...
export const OVER_SECONDS = 30; // ...each over the limit by at least this much
export const SAY_AGAIN_GROWTH = 180; // say the lateness again only if it grew by 3 minutes...
export const SAY_AGAIN_SECONDS = 120; // ...and at most every 2 minutes
export const DROP_AFTER = 30 * 60; // a saved trip this long past its time is let go
export const STOP_CAP = 300; // one stop counts at most 5 minutes (a phone put away on the found screen is not a stop)

export const newTrip = ({ dest, by, setting, now, loop = false }) => ({
  dest: { name: String(dest.name), lat: dest.lat, lon: dest.lon }, by, setting, setAt: now, loop: !!loop,
  legs: [], stops: [], slackLog: [], leg: null, stopAt: null,
  direct: false, lateBy: null, lateSince: null, said: null, over: {}, gone: [],
});

const valid = (t) => t && typeof t === 'object' && t.dest && typeof t.dest.lat === 'number' && typeof t.dest.lon === 'number' && typeof t.by === 'number';
// A trip from a save. null for a save without one (every build before this) or one long past its time.
export function upgradeTrip(t, now) {
  if (!valid(t)) return null;
  if (now > t.by + DROP_AFTER * 1000) return null;
  // The leg or stop under way when the page closed is not measured: the time away would count as walking or stopping.
  return { ...newTrip({ dest: t.dest, by: t.by, setting: t.setting || 1.4, now: t.setAt || now }), ...t, leg: null, stopAt: null };
}

export const LEG_SO_FAR_SECONDS = 60; // the leg in progress counts toward the pace once it is this old
// progress: { meters, seconds } of the leg in progress, or null.
export const tripPace = (trip, progress = null) => walkPace({ setting: trip.setting, legs: progress && progress.seconds >= LEG_SO_FAR_SECONDS ? [...trip.legs, { meters: Math.max(0, progress.meters), seconds: progress.seconds }] : trip.legs });
export const tripStop = (trip, text) => stopSeconds(text, trip.stops);

// direct: street meters from here to the destination. stop: seconds for the next stop.
export function tripPlan(trip, { now, direct, stop = 0, progress = null }) {
  const v = tripPace(trip, progress);
  const left = (trip.by - now) / 1000;
  return { v, left, direct, stop, slack: slackSeconds({ left, direct, v }), late: secondsLate({ left, direct, v }) };
}

// After a late spell, places come back in a later round only if the slack is past the margin plus one stop.
export const canRecover = (trip, { slack, left, stop }) => slack > margin(left) + stop;

// A round's ways are on screen. meters: street meters from here to each way. Ends the stop before it, if any.
export function startLeg(trip, { now, slack, meters }) {
  const stops = trip.stopAt != null ? [...trip.stops, Math.min(STOP_CAP, Math.max(0, Math.round((now - trip.stopAt) / 1000)))] : trip.stops;
  return { ...trip, stops, stopAt: null, leg: { at: now, meters }, slackLog: [...trip.slackLog, { at: now, slack: Math.round(slack) }], over: {}, gone: [] };
}

// Reached the way `thing`: the leg counts toward the pace, and the stop begins. meters: street meters from where the
// leg began to where arrival was noticed (up to 30 m short of the place); without it, to the place itself.
export function arriveAt(trip, { now, thing, meters = null }) {
  const l = trip.leg;
  const m = typeof meters === 'number' && Number.isFinite(meters) ? meters : l && l.meters[thing];
  const legs = l && typeof m === 'number' && now > l.at ? [...trip.legs, { meters: Math.round(m), seconds: Math.round((now - l.at) / 1000) }] : trip.legs;
  return { ...trip, legs, leg: null, stopAt: now };
}

// Two readings HOLD_SECONDS apart, both over by OVER_SECONDS. since: when it was first over (or null).
const held = (since, overBy, now) => (overBy >= OVER_SECONDS ? (since == null ? { since: now, held: false } : { since, held: now - since >= HOLD_SECONDS * 1000 }) : { since: null, held: false });

const destOf = (trip, ways) => ways.find((w) => w.thing === DEST) || { thing: DEST, kind: 'dest', name: trip.dest.name, lat: trip.dest.lat, lon: trip.dest.lon, toDest: 0 };

// One reading. ways: on screen, each with toDest (street meters, fixed when picked). direct: street meters to the
// destination now. toWay(w): street meters from here to w now. Returns { trip, ways, say }.
export function check(trip, { now, ways, direct, toWay, stop }) {
  // The leg so far: the most ground gained toward any way on screen since the leg began.
  const l = trip.leg;
  const gained = l ? Math.max(0, ...ways.filter((w) => typeof l.meters[w.thing] === 'number').map((w) => l.meters[w.thing] - toWay(w))) : 0;
  const progress = l ? { meters: gained, seconds: (now - l.at) / 1000 } : null;
  const p = tripPlan(trip, { now, direct, stop, progress });
  const say = [];
  let t = trip;
  // Falling behind: straight there, said in a few words, and it stays straight there.
  const late = held(t.lateSince, p.late, now);
  t = { ...t, lateSince: late.since };
  if (late.held || t.lateBy != null) {
    const lateBy = Math.max(0, Math.round(p.late));
    const first = t.lateBy == null;
    const grew = t.said && lateBy - t.said.lateBy >= SAY_AGAIN_GROWTH && now - t.said.at >= SAY_AGAIN_SECONDS * 1000;
    t = { ...t, direct: true, lateBy };
    if (first || grew) { say.push(sayLate(t.dest.name, lateBy)); t = { ...t, said: { lateBy, at: now } }; }
    return { trip: t, ways: [destOf(t, ways)], say, v: p.v };
  }
  if (t.direct) return { trip: t, ways: [destOf(t, ways)], say, v: p.v };
  // Each place on screen: taken away once it no longer fits, held for two readings; never back this round.
  const over = { ...t.over };
  const gone = [...t.gone];
  for (const w of ways) {
    if (w.thing === DEST || gone.includes(w.thing)) continue;
    const cost = detourCost({ toX: toWay(w), xToD: w.toDest, direct, v: p.v, stop });
    const h = held(over[w.thing] ?? null, possible(cost, p.slack) ? 0 : cost - p.slack, now);
    over[w.thing] = h.since;
    if (h.held) gone.push(w.thing);
  }
  let kept = ways.filter((w) => !gone.includes(w.thing));
  // The last place just went: the destination is the way, said once.
  if (!kept.some((w) => w.thing !== DEST) && gone.length > t.gone.length) {
    if (!kept.length) kept = [destOf(t, ways)];
    say.push(sayStraight(t.dest.name));
  }
  return { trip: { ...t, over, gone }, ways: kept, say, v: p.v };
}
