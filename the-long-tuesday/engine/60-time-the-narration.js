// When each pre-written narration line is spoken during a set or a stretch.
export function spreadLines(seconds, lines) {
  const n = lines.length;
  return lines.map((text, i) => ({ at: Math.round(((i + 1) / (n + 1)) * seconds * 100) / 100, text }));
}
