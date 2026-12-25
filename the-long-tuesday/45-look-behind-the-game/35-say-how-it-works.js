// The narrative architecture in plain words, for /admin. Every list and number is read from the code or the writing. Pure.
import { OFFER_SIZE, SALIENCE } from '../30-tell-the-story/30-play-the-session.js';
import { PATTERNS } from '../30-tell-the-story/06-sift-the-log.js';
import { TURN_BACK_METERS } from '../30-tell-the-story/32-keep-the-places.js';
import { openersOf } from '../30-tell-the-story/77-open-the-arcs.js';
import { ENDING_RULE } from '../30-tell-the-story/50-pick-the-ending.js';
import { GLIMPSE_METERS, PAST_METERS } from '../35-find-your-way/65-pass-the-places.js';
import { PLACE_KINDS } from '../20-check-the-story/20-find-the-gaps.js';

// What an ending asks for, in words.
function whenTold(e, story) {
  const arcs = (e.closed || []).map((id) => (story.stories.find((s) => s.id === id) || { name: id }).name);
  const asks = [arcs.length && `finished: ${arcs.join(', ')}`, e.minClosed && `${e.minClosed} or more arcs finished`, e.minAvg && `an average of ${e.minAvg} or more, where a scene reached at the pace is 2, a bit slower 1 and slowly 0`];
  return asks.filter(Boolean).join('; ') || 'nothing else fits';
}

export function howItWorks(story) {
  const beats = story.stories.flatMap((s) => s.beats);
  const opened = story.stories.filter((s) => openersOf(story, s.id).length);
  const hubs = story.stories.filter((s) => s.beats.some((b) => (b.opens || []).length));
  const waits = (name) => beats.filter((b) => [...(b.needs || []), ...(b.callbacks || []).map((c) => c.when)].some((n) => {
    const m = String(n).match(/^(?:not )?noticed ([a-z0-9-]+)$/);
    return !!m && (m[1] === name || (name === '<person>-twice' && /-twice$/.test(m[1]) && !PATTERNS.some((p) => p.name === m[1])));
  })).map((b) => b.key);
  const named = [...new Set(beats.flatMap((b) => b.names || []))].length;
  const waited = PATTERNS.some((p) => waits(p.name).length);
  return [
    { h: 'Storylets' },
    { p: `The writing is ${beats.length} storylets in ${story.stories.length} arcs. A storylet is one small scene in one file; an arc is a folder of them, told in order. Every word was written beforehand.` },
    { p: `A trigger is what the player does with their body, such as reaching a place, turning back or standing still. A condition is about what has already happened, such as a name learned or a thing carried. Every storylet has at least one trigger, the kind of place it lives at: ${PLACE_KINDS.join(', ')}.` },
    { h: 'Places and glimpses' },
    { p: `A storylet on offer waits at a real place of its kind. Within about ${GLIMPSE_METERS} meters its glimpse may be told, on the way past. Go ${PAST_METERS} meters beyond and you have run past it, but while you are within ${TURN_BACK_METERS} meters you can turn around for it. Only arriving tells the scene and moves an arc on.` },
    { h: 'Hubs and spokes' },
    { p: `A storylet can open other arcs, which cannot start before. Now ${hubs.length} arcs open others and ${opened.length} have to be opened.` },
    { h: `The next ${OFFER_SIZE}` },
    { p: `Each round the game offers up to ${OFFER_SIZE} storylets: the next one of each open arc whose conditions hold. The arc furthest along comes first and the rest are ranked by score: ${SALIENCE.need} for each thing a storylet needs, ${SALIENCE.noticed} more if that is something noticed in the walk, ${SALIENCE.underWay} plus the number already told for an arc under way, ${SALIENCE.opened} for the first storylet of an arc just opened, and minus ${SALIENCE.sameFace} if someone other than the cat would turn up twice running. One new arc stays on offer. Straight after a storylet that waited on something noticed, the others like it wait a round. Without places (lifting), the first in the ranking is told.` },
    { h: 'What the walk makes' },
    { p: `The game reads shapes off the log of the walk, and a storylet can wait for one with "needs: [noticed name]".${waited ? '' : ' None does yet.'}` },
    { table: { head: ['Name', 'What happened', 'Kind', ...(waited ? ['Waiting on it'] : [])], rows: PATTERNS.map((p) => [p.name, p.says, p.trigger ? 'trigger' : 'condition', ...(waited ? [waits(p.name).join(', ') || 'none yet'] : [])]) } },
    { h: 'Names, things, goals, endings' },
    { p: `There are ${story.people.length} people. Each is known by how they look until a storylet teaches the name (${named} names can be learned). A storylet can give the player one of ${(story.things || []).length} things, and another can ask for it and take it. Each walk opens with one of ${(story.goals || []).length} goals: go somewhere, get there in time, or choose between two promises.` },
    { p: `There are ${story.endings.length} endings. ${ENDING_RULE}` },
    { table: { head: ['Ending', 'Told when', 'Drawn from'], rows: story.endings.map((e) => [e.name, whenTold(e, story), e]) } },
  ];
}

export const wordsIn = (parts) => parts.flatMap((x) => (x.table ? [x.table.head, ...x.table.rows].flat() : [x.p || x.h])).join(' ').split(/\s+/).filter(Boolean).length;
