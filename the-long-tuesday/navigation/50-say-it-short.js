// What the phone says out loud while you walk: as few words as possible.
import { formatDistance, compassWord } from './10-measure-the-ground.js';
import { placeLabel } from './30-pick-the-targets.js';

const kindWord = (o) => (o.kind === 'dest' || o.kind === 'stop' ? o.name : placeLabel(o)); // the destination and a stop say their own names

export const MILESTONES_METERS = [200, 100, 50]; // about 650, 330 and 160 feet

// The milestone you just passed on the way in, or null.
export function milestoneCrossed(before, now) {
  return MILESTONES_METERS.find((m) => before > m && now <= m) ?? null;
}
export const sayMilestone = (option, meters) => `${kindWord(option)}, ${formatDistance(meters)}.`;
// A stop has been reached: which one, and where to now.
export const sayStop = (n, name, next, bearing) => `Stop ${n}, ${name}. Next, ${next}, ${compassWord(bearing)}.`;

// ---- a Sighting ----
// Where it is, seen from the way they are going, and what they can do. angle: how far off that way, in degrees.
export function sayWhere({ side, angle, kind, name, label }) {
  const from = angle < 60 ? `Ahead on the ${side}` : `On your ${side}`;
  return name ? `${from}, ${label === 'Road' || label === 'Trail' ? 'on' : kind === 'corner' ? 'at the corner of' : 'at'} ${name}` : from;
}
// turn: the corner ahead, with the name of the street that leads there. meters: how far it is to that corner, when that is still worth saying.
export const HERE_METERS = 30; // from the corner: the turn is now
export const sayChoice = ({ side, turn }, meters = 0) => `${meters > HERE_METERS ? `In ${formatDistance(meters)}, turn` : 'Turn'} ${side}${turn && turn.name ? ` on ${turn.name}` : ''} to go there, or keep going.`;
