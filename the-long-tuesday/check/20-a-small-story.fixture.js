// A complete little story for the checks to start from. Not real writing.
export const ICON = (r) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}"/></svg>`;
// Forty words, so a scene passes the check's lengths.
const FILL = 'You are standing by the door with one hand on the rail and the other in your pocket. The street is quiet for a minute. Then a bus goes by with nobody on it but the driver, who waves.';
const FROM = { inspiration: 'A book', by: 'A writer', readMore: 'https://example.org/book', drawnFrom: 'The door in chapter one.' };
export const beat = (story, n, more = {}) => ({
  n, key: `${story}/${n}`, with: [], livesAt: ['green'], after: [], needs: [], sets: [], names: [], opens: [], gives: [], takes: [], closes: false,
  promise: 'Go.', glimpse: `Glimpse ${story} ${n}.`, scene: `Scene ${story} ${n}. ${FILL}`, more: '', recap: 'recap', callbacks: [],
  ...FROM,
  icon: '<svg viewBox="0 0 64 64"><path d="M1 1"/></svg>', file: `30-follow-the-stories/${story}/${n}.md`, ...more,
});
const arc = (id, name, r, beats) => ({ id, name, tone: 'plain', description: 'What happens.', notes: { why: 'Why.', feel: 'Feel.', goals: ['Goal.'] }, icon: ICON(r), file: `s/${id}/story.md`, beats });

// Two arcs of three storylets and three people.
export function smallStory() {
  return {
    openings: [{ id: 'start', name: 'Start', goesTo: ['any'], opens: [], opening: 'It begins.', nowhere: 'It begins.', inspiration: 'A book', by: 'A writer', readMore: 'https://example.org/book', drawnFrom: 'The first page.', file: 'opening.md' }],
    people: [
      { id: 'cat', name: 'Cat', seenAs: 'a cat', icon: ICON(5), file: 'p/cat.md' },
      { id: 'ann', name: 'Ann', seenAs: 'a woman', icon: ICON(6), file: 'p/ann.md' },
      { id: 'bob', name: 'Bob', seenAs: 'a man', icon: ICON(7), file: 'p/bob.md' },
    ],
    stories: [
      arc('one', 'One', 8, [beat('one', 1, { with: ['cat', 'ann'] }), beat('one', 2, { with: ['bob'] }), beat('one', 3, { with: ['cat'], closes: true })]),
      arc('two', 'Two', 9, [beat('two', 1, { with: ['ann', 'cat'] }), beat('two', 2, { with: ['bob'], after: ['one/1'], callbacks: [{ when: 'one/2', text: 'Again.' }] }), beat('two', 3, { with: ['cat'], closes: true })]),
    ],
    exercises: [{ id: 'squat', name: 'Squats', seconds: 40, doText: 'do', swap: 'swap', lines: ['1', '2', '3'], file: 'm/squat.md' }],
    endings: [
      { id: 'both', name: 'Both', closed: ['one', 'two'], minClosed: 0, minAvg: 0, unknownKeys: [], ...FROM, text: 'both', file: 'e/1.md' },
      { id: 'some', name: 'Some', closed: [], minClosed: 1, minAvg: 0, unknownKeys: [], ...FROM, text: 'some', file: 'e/2.md' },
      { id: 'none', name: 'None', closed: [], minClosed: 0, minAvg: 0, unknownKeys: [], ...FROM, text: 'none', file: 'e/3.md' },
    ],
  };
}
