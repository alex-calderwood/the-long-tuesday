// Three small stories and three people, just big enough to test the engine. Not real writing.
const ICON = (r) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}"/></svg>`;
const L = (t) => ({ success: `${t} success`, slip: `${t} slip`, fail: `${t} fail` });
const beat = (story, n, more = {}) => ({ n, key: `${story}/${n}`, with: [], livesAt: ['green', 'corner'], after: [], closes: false, lead: `lead ${story}/${n}`, lines: ['1', '2', '3'], levels: L(`${story}/${n}`), recap: `recap ${story}/${n}`, callbacks: [], ...more });

export function tinyStory() {
  return {
    opening: { opening: 'It begins.', recapIntro: 'So far.', recapEmpty: 'Nothing yet.' },
    people: [
      { id: 'cat', name: 'Cat', icon: ICON(5), appearsMost: true },
      { id: 'ann', name: 'Ann', icon: ICON(6), appearsMost: false },
      { id: 'bob', name: 'Bob', icon: ICON(7), appearsMost: false },
    ],
    stories: [
      { id: 'one', name: 'One', icon: ICON(8), beats: [beat('one', 1, { with: ['cat', 'ann'] }), beat('one', 2, { with: ['bob'] }), beat('one', 3, { with: ['cat'], closes: true })] },
      { id: 'two', name: 'Two', icon: ICON(9), beats: [beat('two', 1, { with: ['ann'] }), beat('two', 2, { with: ['bob', 'cat'], after: ['one/2'], callbacks: [{ when: 'one/1', text: 'Ann remembers.' }] }), beat('two', 3, { with: ['cat'], closes: true })] },
      { id: 'three', name: 'Three', icon: ICON(10), beats: [beat('three', 1), beat('three', 2, { with: ['ann'] }), beat('three', 3, { with: ['bob', 'cat'], closes: true })] },
    ],
    exercises: ['a', 'b'].map((id) => ({ id: `ex-${id}`, name: `Move ${id}`, seconds: 30, doText: 'do', swap: 'swap', lines: [`${id}1`, `${id}2`, `${id}3`] })),
    endings: [
      { id: 'two-closed', name: 'Two closed', closed: ['two'], minClosed: 0, minAvg: 0, text: 'two ending' },
      { id: 'great', name: 'Great', closed: [], minClosed: 2, minAvg: 1.5, text: 'great ending' },
      { id: 'one-closed', name: 'Any closed', closed: [], minClosed: 1, minAvg: 0, text: 'closed ending' },
      { id: 'fallback', name: 'Fallback', closed: [], minClosed: 0, minAvg: 0, text: 'fallback ending' },
    ],
  };
}
