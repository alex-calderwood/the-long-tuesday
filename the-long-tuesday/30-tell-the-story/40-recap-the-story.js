// "So far": the pre-written recap line of each beat played, in the order played.
export const SPOKEN_LINES = 6;

export function recap(state, story) {
  const byKey = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
  const lines = (state.done || []).map((d) => byKey.get(d.key)).filter(Boolean).map((b) => b.recap);
  if (!lines.length) return { intro: story.opening.recapEmpty, lines, spoken: story.opening.recapEmpty };
  // Spoken: the intro and the most recent few lines, so it stays short. The page shows all of them.
  const spoken = [story.opening.recapIntro, ...lines.slice(-SPOKEN_LINES)].join('\n');
  return { intro: story.opening.recapIntro, lines, spoken };
}
