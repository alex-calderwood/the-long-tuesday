// Release s3d in a headless browser at 390 px: a practice session where every arrival shows a micro-event under the beat,
// an arc told in four steps, and the last screen settling the arcs still open when the player stops.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node 50-put-it-online/70-show-the-arcs.mjs <base url> <screenshot dir>
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [BASE, SHOTS] = process.argv.slice(2);
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ` (${extra})` : ''));
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(BASE + '/?stretch=2'); await p.click('[data-act=enter]');
await p.click('[data-act=runSetup]'); await p.check('input[name=source][value=practice]');
await p.selectOption('select[data-set=stretch]', '2');
await p.click('[data-act=beginRun]'); await p.click('[data-act=begin]');
const told = [];
for (let i = 0; i < 9; i++) {
  await p.waitForSelector('[data-act=startEffort]');
  await p.click('[data-act=startEffort]');
  await p.waitForSelector('[data-act=next], [data-act=finish].primary', { timeout: 15000 });
  const f = p.locator('.fragment');
  const n = await f.count();
  const row = { n, arc: n ? await f.first().getAttribute('data-arc') : null, at: n ? await f.first().getAttribute('data-at') : null, text: n ? (await f.first().innerText()).replace(/\n+/g, ' ') : '', icon: n ? await f.first().locator('svg').count() : 0 };
  told.push(row);
  if (i === 0) await p.screenshot({ path: `${SHOTS}/r3-01-first-arrival-with-fragment.png`, fullPage: true });
  if (row.at === 'closure') await p.screenshot({ path: `${SHOTS}/r3-02-an-arc-closes.png`, fullPage: true });
  if (i < 8) await p.click('[data-act=next]');
}
check('every arrival shows exactly one micro-event, with its drawing', told.every((r) => r.n === 1 && r.icon === 1), JSON.stringify(told.map((r) => [r.n, r.icon])));
const byArc = {};
for (const r of told) (byArc[r.arc] = byArc[r.arc] || []).push(r.at);
const order = ['opening', 'development', 'turn', 'closure'];
check('each arc is told in order, opening first', Object.values(byArc).every((ats) => ats.every((a, i) => a === order[i])), JSON.stringify(byArc));
check('at most two arcs are open at a time', (() => { let open = new Set(), worst = 0; for (const r of told) { if (r.at === 'opening') open.add(r.arc); if (r.at === 'closure') open.delete(r.arc); worst = Math.max(worst, open.size); } return worst <= 2; })());
check('an arc closed within nine arrivals', told.some((r) => r.at === 'closure'), told.map((r) => `${r.arc}:${r.at}`).join(' '));
check('no two micro-events are the same words', new Set(told.map((r) => r.text)).size === told.length);
// Stop with whatever is open: the last screen tells how each was settled.
const open = Object.entries(byArc).filter(([, ats]) => !ats.includes('closure')).length;
await p.locator('[data-act=finish]').first().click();
await p.waitForSelector('h1');
const settled = await p.locator('[data-settled]').count();
check('stopping settles every arc left open, on the last screen', settled === open, `open ${open}, settled ${settled}`);
check('the last screen shows each settled arc with its drawing', (await p.locator('[data-settled] svg').count()) === settled);
await p.screenshot({ path: `${SHOTS}/r3-03-the-end-settles-the-arcs.png`, fullPage: true });
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(`${ok.length} ok, ${bad.length} bad`); for (const b of bad) console.log('BAD', b); for (const o of ok) console.log('ok ', o);
process.exit(bad.length ? 1 : 0);
