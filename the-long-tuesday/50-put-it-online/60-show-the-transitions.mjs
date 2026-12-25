// Release s3c in a headless browser at 390 px: each of the four ways of moving between screens, caught mid-animation as
// screencast frames, then the screen it lands on. Practice mode with 2-second stretches, so a beat is quick.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/60-show-the-transitions.mjs <base url> <screenshot dir>
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));
const KINDS = ['wipe', 'boxes', 'blinds', 'slide'];

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
async function open(reducedMotion) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion });
  await c.addInitScript(() => {
    window.__moves = [];
    new MutationObserver(() => { const on = document.body.classList.contains('moving'); const last = window.__moves.at(-1); if (!last || last.on !== on) window.__moves.push({ t: Date.now(), on }); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const p = await c.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.goto(BASE + '/?stretch=2'); await p.waitForSelector('.landing');
  await p.click('[data-act=enter]'); await p.click('[data-act=runSetup]');
  await p.check('input[name=source][value=practice]'); await p.click('[data-act=beginRun]'); await p.click('[data-act=begin]');
  await p.waitForSelector('[data-act=startEffort]');
  return p;
}

const p = await open('no-preference');
const cdp = await p.context().newCDPSession(p);
const frames = [];
cdp.on('Page.screencastFrame', async (f) => { frames.push({ t: f.metadata.timestamp * 1000, data: f.data }); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
const taken = {};
for (let i = 0; i < 4; i++) {
  // Beat 1 ends by itself (effort to found: the first way), "next" goes on to the next beat (found to effort: the next way), and so on.
  const before = await p.evaluate(() => window.__moves.length);
  frames.length = 0;
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  if (i % 2 === 0) { await p.click('[data-act=startEffort]'); await p.waitForSelector('[data-act=next], [data-act=finish].primary', { timeout: 15000 }); }
  else await p.click('[data-act=next]');
  await p.waitForFunction((n) => window.__moves.length >= n + 2, before, { timeout: 5000 });
  await p.waitForTimeout(300);
  await cdp.send('Page.stopScreencast');
  const moves = await p.evaluate(() => window.__moves);
  const a = moves.slice(before).find((m) => m.on), b = moves.slice(before).find((m) => !m.on);
  const mid = frames.filter((f) => f.t >= a.t - 30 && f.t <= b.t + 30);
  taken[i] = { ms: b.t - a.t, frames: frames.length, inWindow: mid.length };
  const pick = mid.length <= 5 ? mid : [0, 1, 2, 3, 4].map((k) => mid[Math.round((k * (mid.length - 1)) / 4)]);
  pick.forEach((f, k) => writeFileSync(join(SHOTS, `r2-transition-${i + 1}-${k + 1}.png`), Buffer.from(f.data, 'base64')));
  if (i % 2 === 0) { /* now on the found screen */ } else await p.waitForSelector('[data-act=startEffort]');
}
check('four transitions ran, each under a second', Object.values(taken).length === 4 && Object.values(taken).every((t) => t.ms > 300 && t.ms < 1000), JSON.stringify(taken));
check('frames were caught inside each one', Object.values(taken).every((t) => t.inWindow >= 3), JSON.stringify(taken));
await p.screenshot({ path: join(SHOTS, 'r2-final-screen.png'), fullPage: true });
check('no page errors', p.errors.length === 0, p.errors.join('; '));
check('no words in what is drawn over the screen', (await p.locator('.mv').count()) === 0);

// Reduced motion: no overlay, no class, the screen is simply there.
const r = await open('reduce');
await r.evaluate(() => { window.__moves.length = 0; });
await r.click('[data-act=startEffort]'); await r.waitForSelector('[data-act=next], [data-act=finish].primary', { timeout: 15000 });
check('reduced motion: nothing moved', (await r.evaluate(() => window.__moves.length)) === 0 && (await r.locator('.mv').count()) === 0);
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`); for (const b of bad) console.log('BAD', b); for (const o of ok) console.log('ok ', o);
process.exit(bad.length ? 1 : 0);
