// Three small arcs in the new format: a hub whose second storylet opens two spokes. Just big enough to test with. Not real writing.
import { markStorylet } from './42-say-who-speaks.js';
const ICON = (r) => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}"/></svg>`;
// Forty words and a line of talk, so it passes the check's lengths.
const FILL = 'You are standing by the door with one hand on the rail and the other in your pocket. The street is quiet for a minute. Then a bus goes by with nobody on it but the driver, who waves.';
const FROM = { inspiration: 'A book', by: 'A writer', readMore: 'https://example.org/book', drawnFrom: 'The door in chapter one.' };
export const scene = (arc, n, more = {}) => markStorylet({
  n, key: `${arc}/${n}`, with: [], livesAt: ['food'], after: [], needs: [], sets: [], names: [], opens: [], gives: [], takes: [], closes: false,
  promise: `Promise ${arc} ${n}`, glimpse: `Glimpse ${arc} ${n}. It has a second sentence.`, scene: `Scene ${arc} ${n}. ${FILL}`, more: '', recap: `Recap ${arc} ${n}.`,
  callbacks: [],
  ...FROM,
  icon: ICON(n), file: `30-follow-the-stories/${arc}/${n}.md`, ...more,
});
const arc = (id, name, beats) => ({ id, name, loose: false, tone: 'plain', description: 'What happens.', notes: { why: 'Why.', feel: 'Feel.', goals: ['Goal.'] }, icon: ICON(20 + id.length), beats, file: `30-follow-the-stories/${id}/story.md` });

export function tinyHub() {
  return {
    openings: [{ id: 'start', name: 'Start', goesTo: ['any'], opens: [], opening: 'It begins.', nowhere: 'It begins.', inspiration: 'A book', by: 'A writer', readMore: 'https://example.org/book', drawnFrom: 'The first page.' }],
    people: [
      { id: 'cat', name: 'The cat', seenAs: 'an orange cat', icon: ICON(5), file: 'p/cat.md' },
      { id: 'ann', name: 'Ann', seenAs: 'a woman in a red hat', icon: ICON(6), file: 'p/ann.md' },
      { id: 'bob', name: 'Bob', seenAs: 'a man with a ladder', icon: ICON(7), file: 'p/bob.md' },
    ],
    things: [{ id: 'can', name: 'A can of soup', text: 'It is warm.', icon: ICON(8), file: 't/can.md' }],
    stories: [
      arc('hub', 'The hub', [
        scene('hub', 1, { with: ['ann', 'cat'], livesAt: ['transit'], more: 'More hub 1. [ann] "Still here?" she asks.' }),
        scene('hub', 2, { with: ['ann', 'cat'], livesAt: ['food'], names: ['ann'], gives: ['can'], opens: ['left', 'right'], more: 'More hub 2. They are still at the door.', scene: `[a voice] "Ann," says a voice. "Give them the can." Ann does.\n\n[ann] "Here," she says. ${FILL}` }),
        scene('hub', 3, { with: ['ann', 'cat'], livesAt: ['green'], closes: true, callbacks: [{ when: 'fail', text: 'You came slowly.' }, { when: 'carrying can', text: 'The can is still warm.' }, { when: 'closed left', text: 'Bob waves.' }] }),
      ]),
      arc('left', 'The left spoke', [
        scene('left', 1, { with: ['cat', 'bob'], livesAt: ['corner'], takes: ['can'], names: ['bob'], scene: `[a neighbor] "Bob!" somebody shouts. ${FILL}` }),
        scene('left', 2, { with: ['bob'], livesAt: ['books'], closes: true }),
      ]),
      arc('right', 'The right spoke', [
        scene('right', 1, { with: ['cat'], livesAt: ['corner'] }),
        scene('right', 2, { with: ['cat'], livesAt: ['water'], closes: true }),
      ]),
    ],
    exercises: [{ id: 'squat', name: 'Squats', seconds: 40, doText: 'do', swap: 'swap', lines: ['1', '2', '3'], file: 'm/squat.md' }],
    endings: [
      { id: 'both', name: 'Both', closed: ['left', 'right'], minClosed: 0, minAvg: 0, unknownKeys: [], ...FROM, text: 'both', file: 'e/1.md' },
      { id: 'some', name: 'Some', closed: [], minClosed: 1, minAvg: 0, unknownKeys: [], ...FROM, text: 'some', file: 'e/2.md' },
      { id: 'none', name: 'None', closed: [], minClosed: 0, minAvg: 0, unknownKeys: [], ...FROM, text: 'none', file: 'e/3.md' },
    ],
  };
}
