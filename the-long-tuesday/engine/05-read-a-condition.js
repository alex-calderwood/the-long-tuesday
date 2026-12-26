// Reads one condition a writer wrote in "needs:" or "## if". Pure, no imports, so the check and the engine share it.
export const CONDITION_FORMS = ['opening id', 'story/n (played)', 'played story/n', 'story/n at fail|slip|success', 'closed story', 'met person', 'visited kind', 'round >= N', 'minutes >= N', 'goals met >= N', 'goals dropped >= N', 'noticed pattern', 'named person', 'carrying thing', 'opened arc', 'passed kind', 'flag', 'not <any of these>'];
const LEVEL_NAMES = ['success', 'slip', 'fail'];
export function parseCondition(text) {
  const c = String(text).trim();
  let m;
  if ((m = c.match(/^not\s+(.+)$/))) { const inner = parseCondition(m[1]); return inner && { type: 'not', inner }; }
  if ((m = c.match(/^(?:played\s+)?([a-z0-9-]+\/\d+)$/))) return { type: 'played', key: m[1] };
  if ((m = c.match(/^([a-z0-9-]+\/\d+)\s+at\s+(success|slip|fail)$/))) return { type: 'at', key: m[1], level: m[2] };
  if ((m = c.match(/^closed\s+([a-z0-9-]+)$/))) return { type: 'closed', story: m[1] };
  if ((m = c.match(/^met\s+([a-z0-9-]+)$/))) return { type: 'met', person: m[1] };
  if ((m = c.match(/^visited\s+([a-z]+)$/))) return { type: 'visited', kind: m[1] };
  if ((m = c.match(/^(round|minutes)\s*>=\s*(\d+)$/))) return { type: m[1], n: Number(m[2]) };
  if ((m = c.match(/^goals\s+(met|dropped)\s*>=\s*(\d+)$/))) return { type: 'goals', status: m[1], n: Number(m[2]) };
  if ((m = c.match(/^noticed\s+([a-z0-9-]+)$/))) return { type: 'noticed', pattern: m[1] };
  if ((m = c.match(/^named\s+([a-z0-9-]+)$/))) return { type: 'named', person: m[1] };
  if ((m = c.match(/^carrying\s+([a-z0-9-]+)$/))) return { type: 'carrying', thing: m[1] };
  if ((m = c.match(/^opened\s+([a-z0-9-]+)$/))) return { type: 'opened', story: m[1] };
  if ((m = c.match(/^opening\s+([a-z0-9-]+)$/))) return { type: 'opening', opening: m[1] };
  if ((m = c.match(/^passed\s+([a-z]+)$/))) return { type: 'passed', kind: m[1] };
  if (LEVEL_NAMES.includes(c)) return { type: 'level', level: c }; // only in "## if": how you came to this storylet
  if ((m = c.match(/^([a-z0-9-]+)$/))) return { type: 'flag', flag: m[1] };
  return null;
}
