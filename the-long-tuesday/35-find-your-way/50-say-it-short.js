// What the phone says out loud while you walk: as few words as possible.
import { compassWord, formatDistance } from './10-measure-the-ground.js';
import { KIND_LABEL } from './30-pick-the-targets.js';

const kindWord = (o) => (o.kind === 'dest' ? o.name : KIND_LABEL[o.kind] || 'Place'); // the destination says its own name

// "Park, north. Corner, east." Nothing else.
export const sayOptions = (options) => options.map((o) => `${kindWord(o)}, ${compassWord(o.bearing)}.`).join(' ');

export const MILESTONES_METERS = [200, 100, 50]; // about 650, 330 and 160 feet

// The milestone you just passed on the way in, or null.
export function milestoneCrossed(before, now) {
  return MILESTONES_METERS.find((m) => before > m && now <= m) ?? null;
}
export const sayMilestone = (option, meters) => `${kindWord(option)}, ${formatDistance(meters)}.`;

export function firstSentence(text) {
  const m = String(text || '').trim().match(/^[\s\S]*?[.!?](?=\s|$)/);
  return m ? m[0] : String(text || '').trim();
}

// On finding something: its name and one sentence. The whole passage is on the screen.
export const sayFound = (name, text) => `${name}. ${firstSentence(text)}`;
