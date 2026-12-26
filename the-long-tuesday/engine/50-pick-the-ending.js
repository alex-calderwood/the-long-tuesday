// Which ending? A rule the writers can read.
import { LEVELS } from '../check/20-find-the-gaps.js';

export const ENDING_RULE =
  'Endings are tried in file order and the first ending whose conditions are all met is played. The last ending is the fallback and has no conditions.';

const POINTS = { success: 2, slip: 1, fail: 0 };

export function summarise(state, story) {
  const done = state.done || [];
  const avg = done.length ? done.reduce((t, d) => t + POINTS[d.level], 0) / done.length : 0;
  const closed = story.stories.filter((s) => done.filter((d) => d.story === s.id).length >= s.beats.length).map((s) => s.id);
  return { closed, avg };
}

export function pickEnding(state, story) {
  const { closed, avg } = summarise(state, story);
  const matches = (e) => (!(e.opening || []).length || e.opening.includes(state.opener)) && (e.closed || []).every((id) => closed.includes(id)) && closed.length >= (e.minClosed || 0) && avg >= (e.minAvg || 0);
  return story.endings.find(matches) || story.endings[story.endings.length - 1];
}

export { LEVELS };
