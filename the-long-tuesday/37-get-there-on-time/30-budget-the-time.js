// Time left into a distance budget, at the player's own pace. Pure numbers: seconds, meters, meters per second.
// Distances are street meters from 20-measure-the-streets, so a pace measured in them cancels any steady bias.

export const PRIOR_SHARE = 0.8; // before anything is measured: 80% of the pace setting (lights, crossings). Setup and walk both use it.
export const BLEND_SECONDS = 300; // measured walking counts T / (T + 5 min)
export const LAST_LEG_SECONDS = 90; // a leg this long or longer counts on its own if it was slower than the walk so far
export const MARGIN_SECONDS = 180; // the margin is the larger of 3 minutes...
export const MARGIN_SHARE = 0.1; // ...and 10% of the time left
export const SLACK_SHARE = 0.5; // one leg may use at most half the slack
export const WORDS_PER_SECOND = 2.5;
export const STOP_EXTRA_SECONDS = 20; // reading the screen and setting off again
export const WINDOW_SECONDS = 3 * 3600; // the arrive-by time must be within 3 hours
export const FAR_METERS = 8000; // further than this in a straight line is too far to walk
export const THERE_METERS = 50;
export const MIN_LOOP_SECONDS = 10 * 60; // a loop needs at least this long to go out and come back

export const margin = (left) => Math.max(MARGIN_SECONDS, MARGIN_SHARE * Math.max(0, left));

// legs: [{ meters, seconds }] of this walk, street meters from where the choice appeared to the place reached.
export function walkPace({ setting, legs = [] }) {
  const prior = PRIOR_SHARE * setting;
  const T = legs.reduce((n, l) => n + l.seconds, 0);
  const M = legs.reduce((n, l) => n + l.meters, 0);
  if (!(T > 0)) return prior;
  let measured = M / T;
  const last = legs.at(-1);
  if (last && last.seconds >= LAST_LEG_SECONDS) measured = Math.min(measured, last.meters / last.seconds);
  measured = Math.min(6, Math.max(0.3, measured));
  const w = T / (T + BLEND_SECONDS);
  return 1 / (w / measured + (1 - w) / prior);
}

const wordCount = (text) => String(text || '').split(/\s+/).filter(Boolean).length;
// A stop: the spoken text plus reading and tapping, or this walk's own average stop if that is longer.
export function stopSeconds(text, measured = []) {
  const said = Math.round(wordCount(text) / WORDS_PER_SECOND + STOP_EXTRA_SECONDS);
  const avg = measured.length ? measured.reduce((a, b) => a + b, 0) / measured.length : 0;
  return Math.max(said, Math.round(avg));
}

// Spare seconds: time left, less the margin, less walking straight there.
export const slackSeconds = ({ left, direct, v }) => left - margin(left) - direct / v;
// What going by X costs of that: the detour, plus the stop at X.
export const detourCost = ({ toX, xToD, direct, v, stop }) => (toX + xToD - direct) / v + stop;
export const possible = (cost, slack) => cost <= slack;
export const allowed = (cost, slack) => slack > 0 && cost <= SLACK_SHARE * slack;
// More than zero: even going straight there now, with no margin, arrives this many seconds late.
export const secondsLate = ({ left, direct, v }) => direct / v - left;

// "18:30" as the next time the phone's clock shows it, in milliseconds. null if it is not a time.
export function nextTime(hhmm, now) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  const d = new Date(now);
  d.setHours(+m[1], +m[2], 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// Before the walk. kind: ok, tight (makes it direct, little to spare), late (can't, even direct), window, far, there.
export function setupVerdict({ now, by, direct, straight = 0, setting }) {
  if (!Number.isFinite(direct) || straight > FAR_METERS) return { kind: 'far' };
  const left = (by - now) / 1000;
  if (!(left > 0) || left > WINDOW_SECONDS) return { kind: 'window' };
  // Too close for the time asked (or standing there): the walk is a loop that ends at the destination, not an arrival.
  if (direct < THERE_METERS) return left < MIN_LOOP_SECONDS ? { kind: 'short', left } : { kind: 'loop', left };
  const need = direct / (PRIOR_SHARE * setting);
  const arrive = now + Math.round(need) * 1000;
  if (need > left) return { kind: 'late', arrive, need, late: need - left };
  return { kind: need + margin(left) > left ? 'tight' : 'ok', spare: left - need, need, arrive };
}

// A time and no destination: a loop back to where the run starts. kind: loop, short (too little time), window.
export function loopVerdict({ now, by }) {
  const left = by ? (by - now) / 1000 : 0;
  if (!(left > 0) || left > WINDOW_SECONDS) return { kind: 'window' };
  return left < MIN_LOOP_SECONDS ? { kind: 'short', left } : { kind: 'loop', left };
}
