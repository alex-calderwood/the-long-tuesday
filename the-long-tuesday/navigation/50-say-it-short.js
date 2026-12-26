// What the phone says out loud while you walk: as few words as possible.
import { formatDistance } from './10-measure-the-ground.js';
import { placeLabel } from './30-pick-the-targets.js';

const kindWord = (o) => (o.kind === 'dest' ? o.name : placeLabel(o)); // the destination says its own name

export const MILESTONES_METERS = [200, 100, 50]; // about 650, 330 and 160 feet

// The milestone you just passed on the way in, or null.
export function milestoneCrossed(before, now) {
  return MILESTONES_METERS.find((m) => before > m && now <= m) ?? null;
}
export const sayMilestone = (option, meters) => `${kindWord(option)}, ${formatDistance(meters)}.`;
