import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseSave, viewGame, filterStorylets } from './30-read-the-game.js';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';
import * as S from '../engine/30-play-the-session.js';
import * as P from '../engine/32-keep-the-places.js';
import * as H from '../engine/78-pick-a-sighting.js';

const story = tinyHub();
const raw = (savedAt, session) => JSON.stringify({ mode: 'run', savedAt, session });
const option = (thing, i) => ({ thing, kind: S.beatOf(story, thing).livesAt[0], name: `Place ${thing}`, lat: 40.73 + i / 1000, lon: -73.99 });
const begun = () => S.begin(S.startSession(story, { mode: 'run', now: 1000 }), story);
const arrive = (s, key, i = 0) => P.arriveAt(S.finishEffort(S.chooseLead({ ...s, offer: [key] }, key, 'place'), story, 'success', { place: option(key, i).kind, now: 2000 }), option(key, i), 2000);

test('the newer of the real game and the test walk is read, and it says which; nothing saved, or nothing readable, is no game', () => {
  const s = begun();
  assert.equal(chooseSave(raw(5, s), raw(9, s)).which, 'test');
  assert.equal(chooseSave(raw(9, s), raw(5, s)).which, 'real');
  assert.equal(chooseSave(raw(9, s), null).which, 'real');
  assert.equal(chooseSave(null, raw(1, s)).which, 'test');
  for (const bad of [null, '{nope', '{"mine":true}', raw(99, null)]) assert.equal(chooseSave(bad, bad).which, null, String(bad));
  assert.equal(chooseSave(raw(99, null), raw(1, s)).which, 'test', 'a forgotten game is no game, however new');
});

test('a save with no time on it is dated by what happened in it', () => {
  const old = (startedAt, at) => JSON.stringify({ session: { ...begun(), startedAt, told: [{ at }] } });
  assert.equal(chooseSave(old(1000, 500), old(2000, 0)).which, 'test');
  assert.equal(chooseSave(old(1000, 5000), old(2000, 0)).which, 'real');
});

test('with no game everything is as at the start of a walk', () => {
  const v = viewGame(chooseSave(null, null), story, 0);
  assert.equal(v.which, null);
  assert.deepEqual(v.arcs.map((a) => a.state), ['open', 'not open', 'not open']);
  assert.deepEqual(v.storylets.filter((x) => x.state === 'available').map((x) => x.key), ['hub/1']);
  assert.equal(v.storylets.filter((x) => x.state === 'waiting').length, v.storylets.length - 1);
  assert.deepEqual([v.places, v.path], [[], []]);
});

test('each arc says its state, who opened it, its hub and spokes, tone and notes', () => {
  const v = viewGame(chooseSave(raw(1, arrive(S.nextRound(arrive(begun(), 'hub/1'), story), 'hub/2')), null), story, 3000);
  const [hub, left] = v.arcs;
  assert.deepEqual([hub.state, hub.spokes.map((x) => x.id), hub.tone, hub.notes.why], ['in progress', ['left', 'right'], 'plain', 'Why.']);
  assert.deepEqual([left.state, left.openedBy, left.hubs.map((x) => x.id)], ['open', 'hub/2', ['hub']]);
});

test('storylets are active, played, available or waiting, and each condition says whether it holds and whether it is a trigger', () => {
  let s = arrive(begun(), 'hub/1');
  const view = (x) => Object.fromEntries(viewGame(chooseSave(raw(1, x), null), story, 3000).storylets.map((y) => [y.key, y]));
  assert.equal(view(s)['hub/1'].state, 'active');
  s = S.setOffer(S.nextRound(s, story), story, ['hub/2']);
  assert.deepEqual([view(s)['hub/1'].state, view(s)['hub/2'].state, view(s)['left/1'].state], ['played', 'active', 'waiting']);
  const [lives, opened] = view(s)['left/1'].conditions;
  assert.deepEqual([lives.trigger, lives.holds, opened.trigger, opened.holds], [true, false, false, false]);
  const ifs = view(s)['hub/3'].ifs;
  assert.deepEqual(ifs.map((c) => [c.text, c.trigger]), [['fail', true], ['carrying can', false], ['closed left', false]]);
  assert.match(ifs[0].says, /slowly/);
});

test('the storylets can be filtered by state and by kind of place', () => {
  const all = viewGame(chooseSave(null, null), story, 0).storylets;
  assert.deepEqual(filterStorylets(all, { state: 'available' }).map((x) => x.key), ['hub/1']);
  assert.deepEqual(filterStorylets(all, { kind: 'corner' }).map((x) => x.key), ['left/1', 'right/1']);
  assert.equal(filterStorylets(all, { state: 'played', kind: 'corner' }).length, 0);
  assert.equal(filterStorylets(all, {}).length, all.length);
});

test('each place says what is or was there: waiting, glimpsed, passed or played; and the path is the walk', () => {
  let s = S.setOffer(begun(), story, ['hub/1']);
  const o = option('hub/1', 1);
  const way = { key: 'hub/1', kind: o.kind, name: o.name, lat: o.lat, lon: o.lon };
  const at = (x) => viewGame(chooseSave(raw(1, x), null), story, 3000).places.map((p) => [p.key, p.status, p.name, p.lat]);
  assert.deepEqual(at({ ...s, ways: [way] }), [['hub/1', 'waiting', o.name, o.lat]]);
  const g = P.glimpseAt(s, story, o, 1500).session;
  assert.deepEqual(at({ ...g, ways: [way] }), [['hub/1', 'glimpsed', o.name, o.lat]]);
  const passed = P.noteAt(g, 'passed', o, 1600);
  assert.equal(at(passed)[0][1], 'passed');
  assert.equal(at(arrive(passed, 'hub/1', 1))[0][1], 'played');
  assert.equal(at({ ...arrive(passed, 'hub/1', 1), places: [], ways: [way] })[0][1], 'played', 'far behind, the log still has it');
  const walked = { ...s, walk: { ...s.walk, path: [{ lat: 40.73, lon: -73.99, t: 1 }, { lat: 40.731, lon: -73.99, t: 2 }] } };
  assert.equal(viewGame(chooseSave(raw(1, walked), null), story, 3000).path.length, 2);
});

test('reading the game changes nothing in the story or the save', () => {
  const text = raw(1, arrive(begun(), 'hub/1'));
  const chosen = chooseSave(text, null);
  const before = JSON.stringify([chosen, story]);
  viewGame(chosen, story, 3000);
  assert.equal(JSON.stringify([chosen, story]), before);
});

test('the distance to the next Sighting, the one on the screen and what is gone are read from the save', () => {
  const place = { kind: 'transit', name: 'Hub stop', lat: 40.73, lon: -73.99, dist: 90, side: 'right', angle: 70, turn: { lat: 40.7303, lon: -73.99, bearing: 90, name: 'Elm Street' } };
  const b = S.setOffer(begun(), story, ['hub/1']), read = (s) => viewGame(chooseSave(raw(1, s), null), story).next;
  assert.deepEqual(read({ ...b, walk: { ...b.walk, meters: 45 } }), { walked: 45, after: 60, sighting: null, gone: [] });
  const s = H.showSighting(b, story, { key: 'hub/1', place }, 60000);
  assert.deepEqual(read(s).sighting, { key: 'hub/1', text: 'Promise hub 1', name: 'Hub stop', kind: 'transit', chosen: false });
  assert.deepEqual(read(H.passSighting(s, story)).gone, [story.stories[0].name]);
  assert.equal(viewGame(chooseSave(null, null), story, 0).next, null);
});
