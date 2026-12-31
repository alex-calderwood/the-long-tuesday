import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tinyHub } from '../engine/05-a-tiny-hub.fixture.js';

// Drive the real setup and walking code with a phone that only reports a position when told to.
const settle = () => new Promise((go) => setImmediate(go));
async function phone(t) {
  const events = {}, list = {}, said = [], stored = new Map(), asked = [];
  const sighting = { thing: 'hub/1', name: 'West Station', lat: 37.675, lon: -122.423, side: 'left', kind: 'transit', text: 'A train.', turn: { lat: 37.675, lon: -122.421 } };
  stored.set('running-story-game', JSON.stringify({ mode: 'run', session: { mode: 'run', phase: 'choose', round: 1, startedAt: 42, done: [], offer: ['hub/1'], sighting } }));
  const app = { classList: { remove() {}, add() {}, toggle() {} }, addEventListener: (k, fn) => { events[k] = fn; }, querySelector: () => null, querySelectorAll: () => [], append() {} };
  let reading, error, ready;
  const started = new Promise((go) => { ready = go; });
  const geo = { watchPosition(ok, fail) { reading = ok; error = fail; }, clearWatch() {} };
  const service = { status: 429 };
  const globals = {
    document: { body: app, getElementById: (id) => ({ app, 'to-list': list })[id], addEventListener() {}, createElement: () => ({ setAttribute() {}, classList: { add() {}, remove() {} }, style: {} }) },
    window: { matchMedia: () => ({ matches: true }), scrollTo() {} }, location: { search: '' },
    navigator: { geolocation: geo, language: 'en-US' }, requestAnimationFrame: (fn) => fn(),
    localStorage: { getItem: (k) => stored.get(k), setItem: (k, v) => stored.set(k, v) },
    speechSynthesis: { speak(u) { said.push(u.text); u.onend?.(); }, cancel() {} },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    setInterval() {},
    async fetch(url) {
      if (url === './story.json') return { json: tinyHub };
      if (url.startsWith('./version.json')) { ready(); return { json: () => ({}) }; }
      if (url === './map/index.json') return { json: () => ({ tiles: [] }) };
      if (url.startsWith('/api/geocode')) return { ok: false, status: 429 };
      if (!url.startsWith('/api/area')) return { ok: false };
      asked.push(url);
      return service.status === 200 ? { ok: true, json: () => ({ elements: [
        { type: 'way', tags: { highway: 'residential', name: 'Oak Street' }, geometry: [{ lat: 37.775, lon: -122.424 }, { lat: 37.775, lon: -122.414 }] },
      ] }) } : { ok: false, status: service.status };
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const was = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { if (was) Object.defineProperty(globalThis, key, was); else delete globalThis[key]; });
  }
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await import('./60-start-the-game.js');
  await started;
  const tap = (act, more = {}) => events.click({ target: { closest: () => ({ dataset: { act, ...more } }) } });
  const fix = (latitude = 37.775) => reading({ coords: { latitude, longitude: -122.4194, accuracy: 5, speed: 0 } });
  const wait = async (ms) => { t.mock.timers.tick(ms); await settle(); };
  const game = () => JSON.parse(stored.get('running-story-game')).session;
  return { tap, fix, wait, game, app, service, said, asked, list, events, refuse: () => error({ code: 1 }) };
}

test('lookup limits during setup and on a walk', async (t) => {
  const { tap, refuse, app, events, list, wait, service, fix, asked, said, game } = await phone(t);
  const busy = /id="map-busy">([^<]+)/;
  tap('enter');
  await t.test('a saved sighting keeps its arrow while more map waits, and ending the walk stops retries', async () => {
    tap('resume'); fix(37.675); await settle();
    assert.match(app.innerHTML, busy);
    assert.match(app.innerHTML, /West Station[\s\S]*class="arrow"/);
    assert.equal(game().startedAt, 42);
    tap('menu'); tap('endWalk'); tap('again');
    const n = asked.length;
    await wait(300000);
    assert.equal(asked.length, n);
  });
  await t.test('an address limit leaves the location instructions and the map choice on the address step', async () => {
    tap('runSetup'); tap('useLocation'); refuse(); await settle();
    assert.match(app.innerHTML, /Start where\?[\s\S]*id="no-location"[\s\S]*Choose on the map/);
    events.input({ target: { id: 'to-q', value: '424 Arrow Hill Drive' } });
    await wait(700);
    assert.match(list.innerHTML, /A lot of addresses have been looked up today\. Try again later, or choose on the map\./);
  });
  const start = async (status) => {
    service.status = status;
    tap('runSetup'); tap('useLocation'); fix(); await settle();
    tap('goRoute', { loop: '1' }); tap('beginRun'); await settle();
  };
  await t.test('Try again after a 502 can lead to a 429, then automatic checks even without new readings', async () => {
    await start(502);
    assert.match(app.innerHTML, /No map yet[\s\S]*tryAgain/);
    said.length = 0;
    const before = game();
    service.status = 429;
    tap('tryAgain'); fix(); await settle();
    assert.match(app.innerHTML, /Go in any direction[\s\S]*id="map-busy"[\s\S]*It begins\./);
    const note = busy.exec(app.innerHTML)[1], n = asked.length;
    await wait(299999);
    assert.equal(asked.length, n);
    await wait(1);
    assert.ok(asked.length > n);
    assert.equal(said.filter((s) => s === note).length, 1);
    assert.deepEqual(game(), before);
    service.status = 200;
    await wait(300000);
    assert.doesNotMatch(app.innerHTML, busy);
    assert.ok(window.__trip().loose);
  });
  await t.test('crossing into a refused block during a walk retries at the latest position', async () => {
    tap('menu'); tap('endWalk'); tap('again');
    await start(200);
    service.status = 429;
    fix(37.875); await settle();
    assert.match(app.innerHTML, busy);
    const n = asked.length;
    fix(37.975); await settle();
    assert.equal(asked.length, n);
    service.status = 200;
    await wait(300000);
    assert.match(asked[n], /k=759_/);
    assert.doesNotMatch(app.innerHTML, busy);
  });
});
