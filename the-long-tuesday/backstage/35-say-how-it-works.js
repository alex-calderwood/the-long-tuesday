// The narrative architecture in plain words, for /admin. Every list and number is read from the code or the writing. Pure.
import { SALIENCE } from '../engine/30-play-the-session.js';
import { PATTERNS } from '../engine/06-sift-the-log.js';
import { TURN_BACK_METERS } from '../engine/32-keep-the-places.js';
import { SPOTS, FULL_WAIT_MINUTES, HALF, ON_THE_WAY_METERS, CLOSE_METERS, HUNGRY_METERS, beginsAnywhere } from '../engine/78-fill-the-spots.js';
import { hasToBeOpened } from '../engine/77-open-the-arcs.js';
import { ENDING_RULE } from '../engine/50-pick-the-ending.js';
import { GLIMPSE_METERS, PAST_METERS } from '../navigation/65-pass-the-places.js';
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
    { p: `Every walk begins with one of ${(story.openings || []).length} openings: where the player is going, and why. It is picked at random from those that fit the destination, and one that names its kind of place counts twice. The arc it opens comes up after the first ${ON_THE_WAY_METERS} meters.` },
    { table: { head: ['Opening', 'Destinations', 'Opens', 'Drawn from'], rows: (story.openings || []).map((o) => [o.name, [...(o.goesTo || []).map((k) => (k === 'any' ? 'any other' : k)), ...(o.nowhere ? ['none'] : [])].join(', '), (o.opens || []).map(arcName).join(', '), o]) } },
    { h: 'Storylets' },
    { p: `There are ${beats.length} storylets in ${story.stories.length} arcs. A storylet is one small scene in one file; an arc is a folder of them, played in order. The sentences are written in advance. Words such as $color come from ${(story.words || []).length} shared sets.` },
    { p: `A trigger is what the player does with their body, such as reaching a place or turning back. A condition is about what has already happened, such as a name learned. Every storylet has at least one trigger, the kind of place it lives at: ${PLACE_KINDS.join(', ')}.` },
    { h: 'Spots, hooks and hunger' },
    { p: `A walk starts with the destination, or a loose direction. The game keeps ${SPOTS} spots, places near the player where a storylet waits, and they start empty. The next storylet of an arc under way fills one at once.` },
    { p: `A new arc begins with its hook: a line of its own, or the title of its first storylet. ${hooks.length - anywhere} hooks wait for their kind of place and ${anywhere} can come up anywhere.` },
    { p: `Hunger is how long the player has seen nothing new. It is full after ${FULL_WAIT_MINUTES} minutes with every spot taken, and after ${FULL_WAIT_MINUTES / (1 + SPOTS)} with all ${SPOTS} empty. From ${HALF * 100}% a hook comes up within ${CLOSE_METERS} meters of its kind of place. At 100% the game picks a hook at random, within ${HUNGRY_METERS} meters. While every spot is taken nothing new comes up, and no spot is emptied because time has passed.` },
    { h: 'What the player hears' },
    { p: `Within about ${GLIMPSE_METERS} meters of a spot they hear the text for running past (glimpse). ${PAST_METERS} meters beyond it they have run past, but within ${TURN_BACK_METERS} meters they can turn around. Only arriving plays the scene and moves the arc on.` },
    { h: 'Arcs that open other arcs' },
    { p: `A storylet can open other arcs, which cannot start before, and so can an opening. ${hubs.length} arcs open others and ${opened.length} have to be opened.` },
    { h: 'Which storylet comes first' },
    { p: `Storylets whose conditions are met are ranked by score: ${SALIENCE.need} for each thing needed, ${SALIENCE.noticed} more if it was noticed in the walk, ${SALIENCE.underWay} plus the number already played for an arc under way, ${SALIENCE.opened} for an arc just opened, and minus ${SALIENCE.sameFace} if somebody other than the cat would turn up twice running. Without places (lifting), the first is played.` },
    { h: 'Movements the game detects' },
    { p: `The game reads shapes off the log of the walk, and a storylet can wait for one with "needs: [noticed name]".${waited ? '' : ' None does yet.'}` },
    { table: { head: ['Name', 'What happened', 'Kind', ...(waited ? ['Waiting on it'] : [])], rows: PATTERNS.map((p) => [p.name, p.says, p.trigger ? 'trigger' : 'condition', ...(waited ? [waits(p.name).join(', ') || 'none yet'] : [])]) } },
    { h: 'Names, things, goals, endings' },
    { p: `There are ${story.people.length} people. Each is known by how they look until a storylet teaches the name (${named} names can be learned). A storylet can give the player one of ${(story.things || []).length} things, and another can ask for it and take it. There are ${(story.goals || []).length} goals: go somewhere, get there in time, or choose between two promises.` },
    { p: `There are ${story.endings.length} endings. ${ENDING_RULE}` },
    { table: { head: ['Ending', 'Played when', 'Drawn from'], rows: story.endings.map((e) => [e.name, whenTold(e, story), e]) } },
  ];
}

export const wordsIn = (parts) => parts.flatMap((x) => (x.table ? [x.table.head, ...x.table.rows].flat() : [x.p || x.h])).join(' ').split(/\s+/).filter(Boolean).length;
