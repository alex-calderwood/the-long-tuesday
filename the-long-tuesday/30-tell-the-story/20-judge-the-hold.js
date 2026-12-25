// Run mode: did you hold the pace for the stretch?
import { LEVELS } from '../20-check-the-story/20-find-the-gaps.js';

export const HOLD_RULE =
  'Held the pace for more than 85% of the stretch: success. Half or more: slip. Less than half: fail.';

export function levelFromHold(heldSeconds, totalSeconds) {
  if (!(totalSeconds > 0)) throw new Error('the stretch has no length');
  const f = heldSeconds / totalSeconds;
  if (f > 0.85) return LEVELS[0];
  if (f >= 0.5) return LEVELS[1];
  return LEVELS[2];
}

// An immutable hold. tick(seconds, inBand) returns the next hold.
export function makeHold(stretchSeconds, held = 0, elapsed = 0) {
  const done = elapsed >= stretchSeconds;
  return {
    stretch: stretchSeconds,
    held,
    elapsed,
    done,
    level: done ? levelFromHold(held, stretchSeconds) : null,
    tick(seconds, inBand) {
      const dt = Math.max(0, Math.min(seconds, stretchSeconds - elapsed));
      return makeHold(stretchSeconds, held + (inBand ? dt : 0), elapsed + dt);
    },
  };
}
