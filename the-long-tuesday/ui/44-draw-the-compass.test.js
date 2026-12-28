import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dial, aimFrom, turnDial } from './44-draw-the-compass.js';

test('the compass is a ring, one north line and one fixed arrow shape', () => {
  const html = dial(0, 0);
  assert.match(html, /<circle class="rim"[^>]+><line class="north" x1="50" y1="50" x2="50" y2="4"\/><path class="arrow" d="M50 50L4[0-9] [0-9]+V1[0-9]M50 50L5[1-9] [0-9]+V1[0-9]M4[0-9] [0-9]+L50 1[0-5]L5[1-9]/);
  assert.doesNotMatch(html, /sweep|diamond/);
  assert.equal(html.match(/class="arrow" d="([^"]+)/)[1], dial(180, 0).match(/class="arrow" d="([^"]+)/)[1]);
});
test('the whole compass turns with the phone, and north is up until the way it is held is known', () => {
  assert.match(dial(45, -90), /data-north="-90\.0" data-hand="135\.0"[\s\S]*class="ground" transform="rotate\(-90\.0[\s\S]*class="arrow"[^>]*rotate\(135\.0/);
  assert.match(dial(45), /class="ground" transform="rotate\(0\.0/);
});
test('north and the arrow take the short way across the wrap point', () => {
  assert.equal(aimFrom({ north: 170, hand: 0 }, -170, -170).north, 190);
  assert.equal(aimFrom({ north: 0, hand: 175 }, -175, 0).hand, 185);
});
test('it glides there and stops, and with reduced motion it is there at once', () => {
  const part = () => ({ set: {}, setAttribute(k, v) { this.set[k] = v; } });
  const make = () => { const parts = { '.ground': part(), '.arrow': part() }; return { parts, isConnected: true, dataset: { north: '0', hand: '10' }, querySelector: (s) => parts[s] }; };
  const still = make(); turnDial(still, 90, 0, { still: true });
  assert.equal(still.parts['.arrow'].set.transform, 'rotate(90.0 50 50)');
  const was = globalThis.requestAnimationFrame, queue = []; globalThis.requestAnimationFrame = (f) => queue.push(f);
  try {
    const el = make(); turnDial(el, 90, 0); turnDial(el, 90, 0); assert.equal(queue.length, 1, 'one loop, however often it is told');
    let t = 0, n = 0, before = 10; while (queue.length && n++ < 500) { queue.shift()(t += 16); const now = parseFloat(el.parts['.arrow'].set.transform.slice(7)); assert.ok(now >= before - 0.1 && now <= 90); before = now; }
    assert.ok(n < 80, `${n} frames`); assert.equal(before, 90);
  } finally { globalThis.requestAnimationFrame = was; }
});
