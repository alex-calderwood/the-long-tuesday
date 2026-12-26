// Hubs and spokes: a storylet with "opens: [arc]" opens that arc, and an arc that some storylet opens cannot start before.
// An arc is a story folder in 30-follow-the-stories. Worked out from what has been played, so nothing extra is saved. Pure.
// An opening can open arcs too. Those are open from the first step of a walk that began with it, and closed to every other walk.
const doneKeys = (state) => new Set(((state && state.done) || []).map((d) => d.key));

// The storylets that open an arc: none for an arc that is open from the start.
export const openersOf = (story, arcId) => story.stories.flatMap((s) => s.beats.filter((b) => (b.opens || []).includes(arcId)).map((b) => b.key));

export const openingsOf = (story, arcId) => (story.openings || []).filter((o) => (o.opens || []).includes(arcId));
export const hasToBeOpened = (story, arcId) => openersOf(story, arcId).length + openingsOf(story, arcId).length > 0;
export const openedAtTheStart = (state, story, arcId) => !!(state && state.opener) && openingsOf(story, arcId).some((o) => o.id === state.opener);

export function openedBy(state, story, arcId) {
  const openers = openersOf(story, arcId);
  const hit = ((state && state.done) || []).find((d) => openers.includes(d.key));
  return hit ? hit.key : null;
}
export const isOpen = (state, story, arcId) => !hasToBeOpened(story, arcId) || openedAtTheStart(state, story, arcId) || openedBy(state, story, arcId) !== null;

// Every arc: 'not open', 'open' (could start), 'in progress' or 'finished'; who opened it; its next storylets.
export function arcStates(state, story) {
  const done = doneKeys(state);
  return story.stories.map((s) => {
    const left = s.beats.filter((b) => !done.has(b.key)).map((b) => b.key);
    const begun = left.length < s.beats.length;
    const what = begun ? (left.length ? 'in progress' : 'finished') : isOpen(state, story, s.id) ? 'open' : 'not open';
    return { id: s.id, name: s.name, loose: !!s.loose, state: what, openers: openersOf(story, s.id), openings: openingsOf(story, s.id).map((o) => o.name), begunWith: openedAtTheStart(state, story, s.id), openedBy: openedBy(state, story, s.id), done: s.beats.length - left.length, of: s.beats.length, next: s.loose ? left : left.slice(0, 1) };
  });
}
