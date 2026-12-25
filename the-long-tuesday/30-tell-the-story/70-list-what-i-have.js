// What the player has at a glance: the people met (and the last thing that happened with each),
// and the stories started (how far along, and whether they closed). Pure: it only reads the session and the story.
export function listWhatIHave(session, story) {
  const done = (session && session.done) || [];
  const byKey = new Map(story.stories.flatMap((s) => s.beats.map((b) => [b.key, b])));
  const people = story.people.map((p) => {
    const mine = done.map((d) => byKey.get(d.key)).filter((b) => b && (b.with || []).includes(p.id));
    return { id: p.id, name: p.name, icon: p.icon || '', seen: mine.length, latest: mine.length ? mine[mine.length - 1].recap : '' };
  }).filter((p) => p.seen > 0);
  const stories = story.stories.map((s) => {
    const n = done.filter((d) => d.story === s.id).length;
    return { id: s.id, name: s.name, icon: s.icon || '', done: n, total: s.beats.length, closed: n >= s.beats.length };
  }).filter((s) => s.done > 0);
  return { people, stories, closedCount: stories.filter((s) => s.closed).length };
}
