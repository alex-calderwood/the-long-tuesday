// For the headless walks: the one info icon must cover nothing. On the screen now open, at two phone sizes and scrolled to the top, the
// middle and the end, its box is compared with the boxes of all text, buttons, fields and framed parts. Returns what is wrong, or [].
export const SIZES = [{ width: 390, height: 844 }, { width: 375, height: 600 }];

const lookAtPage = () => {
  const icon = document.querySelector('.about summary');
  if (!icon) return ['there is no icon'];
  const about = icon.closest('.about');
  const wrong = [];
  for (const part of [0, 0.5, 1]) {
    window.scrollTo(0, part * Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    const at = icon.getBoundingClientRect();
    if (!at.width || !at.height) return ['the icon is not shown'];
    const hits = (b) => b.width > 0 && b.height > 0 && b.left < at.right - 0.5 && b.right > at.left + 0.5 && b.top < at.bottom - 0.5 && b.bottom > at.top + 0.5;
    const say = (what) => wrong.push(`${what} (scrolled ${part * 100}%)`);
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = words.nextNode(); n; n = words.nextNode()) {
      if (about.contains(n) || !n.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentElement.tagName)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      if ([...r.getClientRects()].some(hits)) say(`text "${n.data.trim().slice(0, 40)}"`);
    }
    for (const el of document.body.querySelectorAll('*')) {
      if (about.contains(el) || el.contains(about) || el.closest('svg svg')) continue;
      const s = getComputedStyle(el);
      if ((/^(BUTTON|INPUT|SELECT|svg|IMG)$/.test(el.tagName) || parseFloat(s.borderTopWidth) > 0) && hits(el.getBoundingClientRect())) say(`${el.tagName.toLowerCase()}.${el.getAttribute('class') || ''}`);
    }
  }
  window.scrollTo(0, 0);
  return wrong;
};

export async function iconTrouble(page) {
  const was = page.viewportSize();
  const out = [];
  for (const size of SIZES) { await page.setViewportSize(size); out.push(...(await page.evaluate(lookAtPage)).map((w) => `${size.width}x${size.height}: ${w}`)); }
  await page.setViewportSize(was);
  return out;
}
