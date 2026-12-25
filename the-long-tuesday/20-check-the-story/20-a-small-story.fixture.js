// A complete little story for the checks to start from. Not real writing.
export const ICON = (r) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}"/></svg>`;
export const L = (t) => ({ success: `${t} success`, slip: `${t} slip`, fail: `${t} fail` });
export const beat = (story, n, more = {}) => ({ n, key: `${story}/${n}`, with: [], livesAt: ['green'], after: [], closes: false, lead: 'lead', lines: ['1', '2', '3'], levels: L(`${story}/${n}`), recap: 'recap', callbacks: [], icon: '<svg viewBox="0 0 64 64"><path d="M1 1"/></svg>', file: `30-follow-the-stories/${story}/${n}.md`, ...more });

// Two stories of three beats, three people: the cat in four beats, two others in two each.
export function smallStory() {
  return {
    opening: { opening: 'It begins.', recapIntro: 'So far.', recapEmpty: 'Nothing yet.', file: 'opening.md' },
    people: [
      { id: 'cat', name: 'Cat', icon: ICON(5), appearsMost: true, file: 'p/cat.md' },
      { id: 'ann', name: 'Ann', icon: ICON(6), appearsMost: false, file: 'p/ann.md' },
      { id: 'bob', name: 'Bob', icon: ICON(7), appearsMost: false, file: 'p/bob.md' },
    ],
    stories: [
      { id: 'one', name: 'One', icon: ICON(8), file: 's/one/story.md', beats: [beat('one', 1, { with: ['cat', 'ann'] }), beat('one', 2, { with: ['bob'] }), beat('one', 3, { with: ['cat'], closes: true })] },
      { id: 'two', name: 'Two', icon: ICON(9), file: 's/two/story.md', beats: [beat('two', 1, { with: ['ann', 'cat'] }), beat('two', 2, { with: ['bob'], after: ['one/1'], callbacks: [{ when: 'one/2', text: 'Bob again.' }] }), beat('two', 3, { with: ['cat'], closes: true })] },
    ],
    exercises: [{ id: 'squat', name: 'Squats', seconds: 40, doText: 'do', swap: 'swap', lines: ['1', '2', '3'], file: 'm/squat.md' }],
    endings: [
      { id: 'both', name: 'Both', closed: ['one', 'two'], minClosed: 0, minAvg: 0, unknownKeys: [], text: 'both', file: 'e/1.md' },
      { id: 'some', name: 'Some', closed: [], minClosed: 1, minAvg: 0, unknownKeys: [], text: 'some', file: 'e/2.md' },
      { id: 'none', name: 'None', closed: [], minClosed: 0, minAvg: 0, unknownKeys: [], text: 'none', file: 'e/3.md' },
    ],
  };
}
