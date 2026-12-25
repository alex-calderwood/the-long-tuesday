// How a group of players becomes one level, and how shared dumbbells are passed round.
import { LEVELS } from '../20-check-the-story/20-find-the-gaps.js';

export const GROUP_RULE =
  'The group level is the most common report. If two or more levels tie for most common, the lower level wins (fail is lower than slip, slip is lower than success).';

export function groupLevel(reports) {
  if (!reports.length) throw new Error('groupLevel needs at least one report');
  const counts = Object.fromEntries(LEVELS.map((l) => [l, 0]));
  for (const r of reports) {
    if (!(r in counts)) throw new Error(`"${r}" is not a level`);
    counts[r] += 1;
  }
  const top = Math.max(...Object.values(counts));
  // LEVELS runs high to low, so the last tied level is the lowest
  return LEVELS.filter((l) => counts[l] === top).pop();
}

// reports is { playerId: level }. Everyone currently in the game has to have reported.
export function allReported(players, reports) {
  return players.length > 0 && players.every((p) => LEVELS.includes(reports[p.id] ?? reports[p]));
}

// With fewer dumbbells than players, players take turns holding them; the rest mirror the move with no weight.
export function planTurns(playerIds, dumbbells) {
  const ids = playerIds.map((p) => (typeof p === 'string' ? p : p.id));
  const per = Math.max(1, dumbbells);
  const turns = [];
  for (let i = 0; i < ids.length; i += per) {
    const holders = ids.slice(i, i + per);
    turns.push({ holders, mirrors: ids.filter((id) => !holders.includes(id)) });
  }
  return turns.length ? turns : [{ holders: [], mirrors: [] }];
}
