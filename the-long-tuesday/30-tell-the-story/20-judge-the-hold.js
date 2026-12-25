// How much of the time you held the pace, as a level: more than 85% success, half or more slip, less fail.
import { LEVELS } from '../20-check-the-story/20-find-the-gaps.js';

export function levelFromHold(heldSeconds, totalSeconds) {
  if (!(totalSeconds > 0)) throw new Error('the stretch has no length');
  const f = heldSeconds / totalSeconds;
  if (f > 0.85) return LEVELS[0];
  if (f >= 0.5) return LEVELS[1];
  return LEVELS[2];
}
