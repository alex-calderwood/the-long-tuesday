// The narrative architecture in plain words, for /admin. Every list and number is read from the code or the writing. Pure.
import { SALIENCE } from '../engine/30-play-the-session.js';
import { PATTERNS } from '../engine/06-sift-the-log.js';
import { FIRST_METERS, SHORTEST_METERS, LONGEST_METERS, ANY_PLACE_METERS, LEFT_METERS, beginsAnywhere } from '../engine/78-pick-a-sighting.js';
import { hasToBeOpened } from '../engine/77-open-the-arcs.js';
import { ENDING_RULE } from '../engine/50-pick-the-ending.js';
import { SIGHT_METERS } from '../navigation/32-look-ahead.js';
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';

// What an ending asks for, in words.
function whenTold(e, story) {
  const began = (e.opening || []).map((id) => ((story.openings || []).find((o) => o.id === id) || { name: id }).name);
  const arcs = (e.closed || []).map((id) => (story.stories.find((s) => s.id === id) || { name: id }).name);
  const asks = [began.length && `the walk began with: ${began.join(', ')}`, arcs.length && `finished: ${arcs.join(', ')}`, e.minClosed && `${e.minClosed} or more arcs finished`, e.minAvg && `an average of ${e.minAvg} or more, where a scene reached at the pace is 2, a bit slower 1 and slowly 0`];
  return asks.filter(Boolean).join('; ') || 'nothing else fits';
}

export function howItWorks(story) {
  const beats = story.stories.flatMap((s) => s.beats);
  const opened = story.stories.filter((s) => hasToBeOpened(story, s.id));
  const hubs = story.stories.filter((s) => s.beats.some((b) => (b.opens || []).length));
  const hooks = story.stories.filter((s) => !s.loose), anywhere = hooks.filter(beginsAnywhere).length;
  const waits = (name) => beats.filter((b) => [...(b.needs || []), ...(b.callbacks || []).map((c) => c.when)].some((n) => {
    const m = String(n).match(/^(?:not )?noticed ([a-z0-9-]+)$/);
    return !!m && (m[1] === name || (name === '<person>-twice' && /-twice$/.test(m[1]) && !PATTERNS.some((p) => p.name === m[1])));
  })).map((b) => b.key);
  const named = [...new Set(beats.flatMap((b) => b.names || []))].length;
  const waited = PATTERNS.some((p) => waits(p.name).length);
  const arcName = (id) => (story.stories.find((s) => s.id === id) || { name: id }).name;
  return [
    { h: 'Openings' },
    { p: `Every walk begins with one of ${(story.openings || []).length} openings: where the player is going, and why. Each kind of walk uses all its fitting openings before repeating one. Opening history stays on the player’s device. The arc it opens is the first Sighting, after ${FIRST_METERS} meters. It has an ending of its own, and the opening has a few lines for a walk that ends sooner.` },
    { table: { head: ['Opening', 'Goal', 'Destinations', 'Opens', 'Drawn from'], rows: (story.openings || []).map((o) => [o.name, o.goal || '', [...(o.goesTo || []).map((k) => (k === 'any' ? 'any other' : k)), ...(o.nowhere ? ['none'] : [])].join(', '), (o.opens || []).map(arcName).join(', '), o]) } },
    { h: 'Storylets' },
    { p: `There are ${beats.length} storylets in ${story.stories.length} arcs. A storylet is one small scene in one file; an arc is a folder of them, played in order. Words such as $color come from ${(story.words || []).length} shared sets.` },
    { p: `A trigger is what the player does with their body, such as turning back. A condition is about what has already happened. Every storylet has at least one trigger, the kind of place it lives at: ${PLACE_KINDS.join(', ')}.` },
    { h: 'Sightings' },
    { p: `A Sighting is a storylet at a real place at most ${SIGHT_METERS} meters from a corner ahead, and it comes up a minute or so before that turn. It fills the screen with its glimpse, what can be seen from there.` },
    { p: `The player answers by walking. Turning toward it adds it under their destination, and arriving plays the scene. Keeping going ends its arc for this walk, though an arc under way gets one more Sighting, and the arc of the opening always comes back. So does going ${LEFT_METERS} meters away after turning toward it.` },
    { p: `Only distance brings one up, never time: ${SHORTEST_METERS} to ${LONGEST_METERS} meters after the last new thing, picked by the game. It waits for a scene that is being read aloud.` },
    { h: 'What is seen first' },
    { p: `The arc of the opening, then an arc under way, which waits ${ANY_PLACE_METERS} meters for its own kind of place and then takes any (but never puts grass or water on a corner), then something noticed, then a new arc. ${hooks.length - anywhere} new arcs need their kind of place and ${anywhere} can begin anywhere. The card of a new arc has its hook.` },
    { h: 'Arcs that open other arcs' },
    { p: `A storylet can open other arcs, which cannot start before, and so can an opening. ${hubs.length} arcs open others and ${opened.length} have to be opened.` },
    { h: 'Which storylet comes first' },
    { p: `Storylets whose conditions are met are ranked by score: ${SALIENCE.need} for each thing needed, ${SALIENCE.noticed} more if it was noticed in the walk, ${SALIENCE.underWay} plus the number already played for an arc under way, ${SALIENCE.opened} for an arc just opened, and minus ${SALIENCE.sameFace} if somebody other than the cat would turn up twice running. Without places (lifting), the first is played.` },
    { h: 'Movements the game detects' },
    { p: `The game reads shapes off the log of the walk, and a storylet can wait for one with "needs: [noticed name]".${waited ? '' : ' None does yet.'}` },
    { table: { head: ['Name', 'What happened', 'Kind', ...(waited ? ['Waiting on it'] : [])], rows: PATTERNS.map((p) => [p.name, p.says, p.trigger ? 'trigger' : 'condition', ...(waited ? [waits(p.name).join(', ') || 'none yet'] : [])]) } },
    { h: 'Names, things, goals, endings' },
    { p: `There are ${story.people.length} people. Each is known by how they look until a storylet teaches the name (${named} names can be learned). A storylet can give the player one of ${(story.things || []).length} things, and another can ask for it and take it. There are ${(story.goals || []).length} goals, each a place to get to, with no time limit.` },
    { p: `There are ${story.endings.length} endings. ${ENDING_RULE}` },
    { table: { head: ['Ending', 'Played when', 'Drawn from'], rows: story.endings.map((e) => [e.name, whenTold(e, story), e]) } },
  ];
}

export const wordsIn = (parts) => parts.flatMap((x) => (x.table ? [x.table.head, ...x.table.rows].flat() : [x.p || x.h])).join(' ').split(/\s+/).filter(Boolean).length;
