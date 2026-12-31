import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from './05-a-tiny-hub.fixture.js';
import * as S from './30-play-the-session.js';
import * as H from './78-pick-a-sighting.js';
import { keepWaiting, reachPlace, loadWaiting, AIM, MOST } from './79-keep-places-waiting.js';
import { distanceMeters, bearingDegrees, angleBetween } from '../navigation/10-measure-the-ground.js';

// The hub story and eight more arcs that can begin anywhere.
const many = () => {
  const st = tinyHub(), from = st.stories[1];
  for (const id of 'abcdefgh') st.stories.push({ ...from, id, loose: false, begins: 'anywhere', beats: from.beats.map((b, i) => ({ ...b, key: `${id}/${i + 1}`, story: id, needs: [], takes: [], opens: [] })) });
  return st;
};
const story = many();
const pos = { lat: 40.73, lon: -74 };
const at = (north, east = 0, kind = 'food') => ({ kind, name: `${north},${east}`, lat: pos.lat + north / 111195, lon: pos.lon + east / (111195 * Math.cos((pos.lat * Math.PI) / 180)) });
const data = (places) => ({ places, corners: [], streets: [] });
const round = data([at(150, 0), at(0, 150), at(-150, 0), at(0, -150), at(250, 250), at(160, 10), at(30, 0), at(900, 0)]);
const begun = (st = story) => S.begin(S.startSession(st, { mode: 'run', now: 0 }), st);
const keep = (s, more = {}, st = story) => keepWaiting(s, st, { pos, data: round, now: 0, ...more });
const nos = (s) => s.waiting.map((w) => w.no).sort();

test('with a next place there are three waiting, four in all, numbered; without one there are four', () => {
  const s = keep(begun(), { next: true });
  assert.equal(AIM, 4);
  assert.deepEqual([s.waiting.length, s.routeNo, nos(s)], [3, 1, [2, 3, 4]]);
  const none = keep(begun());
  assert.deepEqual([none.waiting.length, nos(none)], [4, [1, 2, 3, 4]]);
});
test('one per arc, between 80 and 400 m, apart from each other, in different directions', () => {
  const s = keep(begun());
  const arcs = s.waiting.map((w) => w.key.split('/')[0]);
  assert.equal(new Set(arcs).size, arcs.length);
  for (const w of s.waiting) {
    const d = distanceMeters(pos, w);
    assert.ok(d >= 80 && d <= 400, `${w.name} ${d}`);
    for (const x of s.waiting) if (x !== w) assert.ok(distanceMeters(w, x) >= 60 && angleBetween(bearingDegrees(pos, w), bearingDegrees(pos, x)) >= 60, `${w.name} and ${x.name}`);
  }
});
test('none near a place of the route, and never the arc of the Sighting', () => {
  const s = keep(begun(), { places: [at(150, 0)], next: true });
  for (const w of s.waiting) assert.ok(distanceMeters(w, at(150, 0)) > 80);
  const seen = { ...begun(), sighting: { thing: 'a/1', chosen: false, lat: 0, lon: 0 } };
  assert.ok(!keep(seen).waiting.some((w) => w.key.startsWith('a/')));
});
test('they stay, with their numbers, until over 600 m away', () => {
  const s = keep(begun(), { next: true });
  assert.equal(keep(s, { next: true }), s, 'nothing to change');
  const off = keep(s, { next: true, pos: { lat: pos.lat + 300 / 111195, lon: pos.lon } });
  for (const w of off.waiting) if (s.waiting.some((x) => x.key === w.key && x.name === w.name)) assert.equal(w.no, s.waiting.find((x) => x.key === w.key).no);
  const gone = keep(s, { next: true, pos: { lat: pos.lat + 5000 / 111195, lon: pos.lon }, data: data([]) });
  assert.deepEqual(gone.waiting, []);
});
test('when there are fewer real places, there are fewer options and none is made up', () => {
  assert.equal(keep(begun(), { data: data([at(150, 0)]) }).waiting.length, 1);
  assert.deepEqual(keep(begun(), { data: null }).waiting, []);
});
test('a spot on a road with no name is nothing to walk to: it cannot be said', () => {
  const unnamed = { places: [], corners: [], streets: [{ name: '', points: [[pos.lat - 0.004, pos.lon], [pos.lat + 0.004, pos.lon]] }] };
  assert.deepEqual(keep(begun(), { data: unnamed, roads: true }).waiting, []);
});
test('a Sighting turned toward is an option with a number; six would be one too many, and the farthest waiting goes', () => {
  const four = keep(begun());
  const turned = { ...four, sighting: { thing: 'h/1', chosen: true, lat: 0, lon: 0 } };
  const s = keep(turned);
  assert.deepEqual([s.waiting.length, s.sighting.no], [4, 5]);
  const six = keep(s, { next: true });
  assert.equal(MOST, 5);
  assert.deepEqual([six.waiting.length, six.waiting.length + 2], [3, 5]);
  const far = Math.max(...s.waiting.map((w) => distanceMeters(pos, w)));
  assert.ok(six.waiting.every((w) => distanceMeters(pos, w) <= far));
  assert.equal(new Set([...six.waiting.map((w) => w.no), six.sighting.no, six.routeNo]).size, 5);
});
test('a Sighting never takes a waiting storylet or its arc', () => {
  const s = keep(begun(), { next: true });
  const taken = new Set(s.waiting.map((w) => w.key.split('/')[0]));
  const find = () => at(120, 0);
  for (let i = 0; i < 8; i++) {
    const hit = H.nextSighting({ ...s, walk: { path: [], meters: 60 } }, story, { find, now: 0, random: () => i / 8 });
    assert.ok(!taken.has(hit.key.split('/')[0]), hit.key);
  }
});
test('reaching a waiting place chooses it by going there, and leaves the Sighting turned toward alone', () => {
  const s = keep(begun(), { next: true });
  const w = s.waiting[0];
  const offered = S.setOffer(s, story, s.waiting.map((x) => x.key));
  const there = reachPlace(S.chooseLead(offered, w.key, 'place'), story, { thing: w.key });
  assert.equal(there.waiting.some((x) => x.key === w.key), false);
  const turned = reachPlace({ ...s, sighting: { thing: 'h/1', chosen: true } }, story, { thing: w.key });
  assert.equal(turned.sighting.thing, 'h/1');
  assert.equal(reachPlace({ ...s, sighting: { thing: 'h/1', chosen: true } }, story, { thing: 'h/1' }).sighting, null);
});
test('a save keeps the waiting places that still make sense', () => {
  const s = keep(begun(), { next: true });
  const known = new Set(s.waiting.map((w) => w.key));
  assert.deepEqual(loadWaiting([...s.waiting, null, { key: 'zz/1', lat: 1, lon: 2, no: 1 }, { key: s.waiting[0].key }], known, []), s.waiting);
  assert.deepEqual(loadWaiting('x', known, []), []);
  const up = S.upgradeSave(s, story, 0);
  assert.deepEqual([up.waiting, up.routeNo], [s.waiting, 1]);
});
