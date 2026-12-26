// Which ways to offer on a walk with a destination: only places that still get you there on time, chosen the way
// they always are (navigation/30-pick-the-targets), with the destination itself added when fewer than three fit.
import { distanceMeters, bearingDegrees } from '../navigation/10-measure-the-ground.js';
import { pickTargets } from '../navigation/30-pick-the-targets.js';
import { detourCost, allowed, THERE_METERS } from './30-budget-the-time.js';

export const DEST = '@destination'; // the way that is the destination: never a storylet
export const CLEAR_OF_DEST = 80; // meters: a place this close to the destination is not offered as well

export const destWay = (pos, dest) => ({ thing: DEST, fit: true, kind: 'dest', name: dest.name, lat: dest.lat, lon: dest.lon, dist: distanceMeters(pos, dest), bearing: bearingDegrees(pos, dest) });

// plan: { dest, v, slack, stop, direct, toHere(c), toDest(c) } in seconds, meters and meters per second.
// A loop is this same plan with the destination where the walk started: the spare time is spent going out and the ways
// bend home as it runs down, with no second planner. Each leg may use half the slack, so the number of choices before
// everything leads home (the depth of a petal) comes from the time alone.
// Without a plan, exactly today's ways.
export function pickWays(pos, data, things, { round = 1, count = 3, plan = null, held = [], avoid = [], roads = false } = {}) {
  if (!plan) return pickTargets(pos, data, things, { round, count, held, avoid, roads });
  const dest = destWay(pos, plan.dest);
  // Standing at the destination (a loop, at its start or passing home): "home" is not a way, there is nowhere to arrive.
  const atDest = plan.direct < THERE_METERS;
  const unplanned = () => pickTargets(pos, data, things, { round, count, held, avoid, roads });
  const any = things.length || held.length;
  if (!any || !(plan.slack > 0)) return atDest ? (any ? unplanned() : []) : [dest];
  const keep = (c) => distanceMeters(c, plan.dest) > CLEAR_OF_DEST
    && allowed(detourCost({ toX: plan.toHere(c), xToD: plan.toDest(c), direct: plan.direct, v: plan.v, stop: plan.stop }), plan.slack);
  const ways = pickTargets(pos, data, things, { round, count, keep, held, avoid, roads });
  if (ways.length >= count) return ways;
  if (atDest) return ways.length ? ways : unplanned();
  return [...ways, dest].sort((a, b) => a.bearing - b.bearing);
}
