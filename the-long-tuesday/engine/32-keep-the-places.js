// The places where a storylet has been glimpsed or told, so it stays where it was: a storylet only glimpsed still waits there while the
// player is near enough to turn around, and a scene has "more" for somebody who stays or comes back. Only arriving moves an arc on; a glimpse
// changes nothing but the script and the log of the walk. Pure. State: session.places = [{ key, kind, name, lat, lon, told }].
import { distanceMeters } from '../navigation/10-measure-the-ground.js';
import { available, beatOf } from './30-play-the-session.js';
import { addEvent } from './08-log-the-walk.js';

export const TURN_BACK_METERS = 300;

const placesOf = (session) => session.places || [];
const since = (session, now) => now - (session.startedAt ?? now);
const beat = (story, key) => { try { return beatOf(story, key); } catch { return null; } };
const toldKind = (session, key, kind) => (session.told || []).some((t) => t.key === key && t.kind === kind);
const keep = (session, option, told) => [...placesOf(session).filter((p) => p.key !== option.thing), { key: option.thing, kind: option.kind, name: option.name, lat: option.lat, lon: option.lon, told, ...(option.label ? { label: option.label } : {}) }];
const near = (session, pos) => placesOf(session).filter((p) => distanceMeters(pos, p) <= TURN_BACK_METERS);
const asOption = (p) => ({ thing: p.key, kind: p.kind, name: p.name, lat: p.lat, lon: p.lon, fit: true, passed: true, ...(p.label ? { label: p.label } : {}) });
const tell = (session, story, kind, key, place, text, now) => ({ ...session, told: [...(session.told || []), { at: since(session, now), kind, key, place: place.kind || null, where: place.name || '', with: [...(beatOf(story, key).with || [])], text }] });

// kind: one of EVENT_KINDS in 08-log-the-walk.
export const noteAt = (session, kind, option, now = Date.now()) => addEvent(session, { kind, at: since(session, now), key: option.thing, place: option.kind, name: option.name, lat: option.lat, lon: option.lon });

export function glimpseAt(session, story, option, now = Date.now()) {
  const b = beat(story, option.thing);
  if (!b || !b.glimpse || toldKind(session, b.key, 'glimpse')) return { session, text: '' };
  const s = tell(session, story, 'glimpse', b.key, option, b.glimpse, now);
  return { session: noteAt({ ...s, places: keep(s, option, false) }, 'glimpsed', option, now), text: b.glimpse };
}
export const arriveAt = (session, option, now = Date.now()) => noteAt({ ...session, places: keep(session, option, true) }, 'arrived', option, now);

export const hasMore = (session, story, key) => { const b = beat(story, key); return !!(b && b.more && toldKind(session, key, 'scene') && !toldKind(session, key, 'more')); };
export function tellMore(session, story, key, now = Date.now()) {
  if (!hasMore(session, story, key)) return { session, text: '' };
  const text = beatOf(story, key).more;
  const s = tell(session, story, 'more', key, placesOf(session).find((p) => p.key === key) || {}, text, now);
  return { session: s.last && s.last.key === key ? { ...s, last: { ...s.last, more: text } } : s, text };
}

// Glimpsed, not yet arrived at, still playable, and near enough to turn around for.
export function waitingNear(session, story, pos) {
  const open = available(session, story);
  return near(session, pos).filter((p) => !p.told && open.includes(p.key)).map(asOption);
}
export const toldNear = (session, pos) => near(session, pos).filter((p) => p.told).map(asOption);
export const forgetFar = (session, pos) => ({ ...session, places: near(session, pos) });

// A goal's words on arrival belong to the place too, so they are in the script.
export const noteTold = (session, story, kind, option, text, now = Date.now()) => (text && beat(story, option.thing) ? { ...tell(session, story, kind, option.thing, option, text, now) } : session);
