// How well you moved on the way to a place: the share of your moving time spent at or above the pace.
import { levelFromHold } from '../30-tell-the-story/20-judge-the-hold.js';

export const MOVING = 0.5; // meters per second: slower than this is standing at a crossing
export const LEG_RULE = 'While you were moving, you held the pace for more than 85% of the time: success. Half or more: slip. Less: fail. Standing still at a crossing does not count against you.';

export const newLeg = () => ({ moving: 0, atPace: 0 });

export function addSample(leg, seconds, speed, pace) {
  if (!(seconds > 0) || typeof speed !== 'number' || speed < MOVING) return leg;
  const dt = Math.min(seconds, 10);
  return { moving: leg.moving + dt, atPace: leg.atPace + (speed >= pace ? dt : 0) };
}

// With almost no movement to judge (a short hop), you get the benefit of the doubt.
export const legLevel = (leg) => (leg.moving < 5 ? 'success' : levelFromHold(leg.atPace, leg.moving));
