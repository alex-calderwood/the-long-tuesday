import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dial, aimFrom, northAt, turnDial, makeGlide } from './44-draw-the-compass.js';

const arrowOf = (html) => html.match(/class="arrow" d="([^"]+)/)[1];
const nOf = (html) => html.match(/class="north-mark" x="([-\d.]+)" y="([-\d.]+)"[^>]*>N</).slice(1).map(Number);

test('the compass is a ring, one solid arrow, and an N outside the ring; no north line inside', () => {
  const html = dial(0, 0);
  assert.equal(html.match(/<line/g), null);
  assert.equal(html.match(/<path/g).length, 1);
  assert.match(arrowOf(html), /^M[\d. ]+(V[\d.]+|H[\d.]+|L[\d. ]+)+Z$/, 'one closed shape');
  const r = Number(html.match(/class="rim" cx="50" cy="50" r="([\d.]+)"/)[1]), [x, y] = nOf(html);
  assert.ok(x === 50 && 50 - y > r + 6, 'straight up, clear of the ring');
  assert.equal(arrowOf(html), arrowOf(dial(180, 0)), 'one shape, only turned');
});
test('the N travels round the ring to true north and stays upright; the arrow turns to the way to go', () => {
  const html = dial(135, -90);
  assert.match(html, /data-north="-90\.0" data-turn="135\.0"/);
  assert.match(html, /class="arrow" d="[^"]+" transform="rotate\(135\.0 50 50\)"/);
  const [x, y] = nOf(html);
  assert.ok(x < 10 && Math.abs(y - 50) < 0.2, 'facing east, north is on the left');
  assert.doesNotMatch(html.match(/<text[^>]*>/)[0], /transform|rotate/);
  assert.deepEqual(northAt(0).map(Math.round), [50, Math.round(northAt(0)[1])]);
  assert.ok(northAt(90)[0] > 90 && northAt(180)[1] > 90);
});
test('north and the arrow take the short way across the wrap point', () => {
  assert.equal(aimFrom({ north: 170, turn: 0 }, -170, -170).north, 190);
  assert.equal(aimFrom({ north: 0, turn: 175 }, -175, 0).turn, 185);
});
test('a glide moves angles the short way and everything else straight', () => {
  const seen = [], g = makeGlide({ a: 350, x: 0 }, (now) => seen.push({ ...now }), { angles: ['a'] });
  g.to({ a: 10, x: 8 }, { still: true });
  assert.deepEqual(seen.at(-1), { a: 370, x: 8 });
  g.shift('x', -8); g.to({ a: 10, x: 0 }, { still: true });
  assert.deepEqual(seen.at(-1), { a: 370, x: 0 });
});
test('it glides there and stops, and with reduced motion it is there at once', () => {
  const part = () => ({ set: {}, setAttribute(k, v) { this.set[k] = v; } });
  const make = () => { const parts = { '.north-mark': part(), '.arrow': part() }; return { parts, isConnected: true, dataset: { north: '0', turn: '10' }, querySelector: (s) => parts[s] }; };
  const still = make(); turnDial(still, 90, -90, { still: true });
  assert.equal(still.parts['.arrow'].set.transform, 'rotate(90.0 50 50)');
  assert.ok(Number(still.parts['.north-mark'].set.x) < 10);
  const was = globalThis.requestAnimationFrame, queue = []; globalThis.requestAnimationFrame = (f) => queue.push(f);
  try {
    const el = make(); turnDial(el, 90, 0); turnDial(el, 90, 0); assert.equal(queue.length, 1, 'one loop, however often it is told');
    let t = 0, n = 0, before = 10; while (queue.length && n++ < 500) { queue.shift()(t += 16); const now = parseFloat(el.parts['.arrow'].set.transform.slice(7)); assert.ok(now >= before - 0.1 && now <= 90); before = now; }
    assert.ok(n < 80, `${n} frames`); assert.equal(before, 90);
  } finally { globalThis.requestAnimationFrame = was; }
});
