import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dial, diamond, sweepOf, wedge, aimFrom, turnDial } from './44-draw-the-compass.js';

test('what lies between north and the place is filled in, always the short way round', () => {
  assert.deepEqual([60, 180, 200, 300, -60, 359].map((b) => { const { from, to } = sweepOf(b); return [from, to]; }), [[0, 60], [-180, 0], [-160, 0], [-60, 0], [-60, 0], [-1, 0]]);
  for (let b = -400; b < 800; b += 7) { const { from, to } = sweepOf(b); assert.ok(to - from <= 180); }
  assert.equal(wedge(0, 90), 'M50 50L50.00 4.00A46 46 0 0 1 96.00 50.00Z');
});
test('the whole compass turns with the phone, and north is up until the way it is held is known', () => {
  assert.match(dial(45, -90), /data-north="-90\.0" data-hand="135\.0"[\s\S]*class="ground" transform="rotate\(-90\.0[\s\S]*class="arrow"[^>]*rotate\(135\.0/);
  assert.match(dial(45), /class="ground" transform="rotate\(0\.0/);
});
test('the diamond is widest near the ring when the place is near, and near the center when it is far', () => {
  const widest = (m) => Number(diamond(m).match(/L55\.5 ([\d.]+)/)[1]);
  assert.ok(widest(5) < widest(100) && widest(100) < widest(800) && widest(800) < widest(8000));
  assert.ok(widest(0) > 4 && widest(1e6) < 50, 'and never past either end');
});
test('everything turns the short way, over north and at the far side', () => {
  const at = (hand, north = 0) => ({ north, hand, ...sweepOf(hand) });
  assert.equal(aimFrom(at(0, 170), -170, -170).north, 190);
  const over = aimFrom(at(10), -10, 0); assert.deepEqual([over.hand, over.from, over.to], [-10, -10, 0]);
  const far = aimFrom(at(175), -175, 0); assert.equal(far.hand, 185);
  assert.ok(Math.abs(far.from - 0) <= 185 && Math.abs(far.to - 175) <= 185, 'the fill swings over to the other side');
  assert.equal(far.to - far.from, 175);
});
test('it glides there and stops, and with reduced motion it is there at once', () => {
  const part = () => ({ set: {}, setAttribute(k, v) { this.set[k] = v; } });
  const make = () => { const parts = { '.ground': part(), '.arrow': part(), '.sweep': part() }; return { parts, isConnected: true, dataset: { north: '0', hand: '10' }, querySelector: (s) => parts[s] }; };
  const still = make(); turnDial(still, 90, 0, 100, { still: true });
  assert.equal(still.parts['.arrow'].set.transform, 'rotate(90.0 50 50)'); assert.equal(still.parts['.sweep'].set.d, wedge(0, 90));
  const was = globalThis.requestAnimationFrame, queue = []; globalThis.requestAnimationFrame = (f) => queue.push(f);
  try {
    const el = make(); turnDial(el, 90, 0, 100); turnDial(el, 90, 0, 100); assert.equal(queue.length, 1, 'one loop, however often it is told');
    let t = 0, n = 0, before = 10; while (queue.length && n++ < 500) { queue.shift()(t += 16); const now = parseFloat(el.parts['.arrow'].set.transform.slice(7)); assert.ok(now >= before - 0.1 && now <= 90); before = now; }
    assert.ok(n < 80, `${n} frames`); assert.equal(el.parts['.sweep'].set.d, wedge(0, 90));
  } finally { globalThis.requestAnimationFrame = was; }
});
