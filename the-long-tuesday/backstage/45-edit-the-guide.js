// The writing guide on /admin. With `npm run serve` it can be edited here, and Save writes story/HOW-TO-WRITE.md itself. On the public
// site it can only be read, because that site has no way to write to the files.
const FILE = 'story/HOW-TO-WRITE.md';
const GITHUB = `https://github.com/alex-calderwood/the-long-tuesday/edit/main/the-long-tuesday/${FILE}`;

// Where the text comes from, and whether it can be saved. A site with no /guide may answer with some other page, so the header decides.
export async function readGuide(get = fetch) {
  try {
    const r = await get('/guide', { cache: 'no-store' });
    if (r.ok && r.headers.get('x-guide') === 'can-save') return { text: await r.text(), version: r.headers.get('etag'), canSave: true };
  } catch { /* not the local server */ }
  const r = await get('../HOW-TO-WRITE.md');
  if (!r.ok) throw new Error('no guide');
  return { text: await r.text(), version: null, canSave: false };
}

export async function saveGuide(text, version, send = fetch) {
  let r;
  try { r = await send('/guide', { method: 'PUT', headers: { 'content-type': 'text/markdown', 'if-match': version }, body: text }); } catch { return { ok: false, say: 'Not saved: the local server is not answering. Is npm run serve still running?' }; }
  if (r.ok) return { ok: true, version: r.headers.get('etag'), say: `Saved to ${FILE}.` };
  if (r.status === 412) return { ok: false, say: 'Not saved: the file was changed somewhere else since you opened it. Copy your text, then reload this page.' };
  return { ok: false, say: `Not saved: the local server answered ${r.status}.` };
}

export async function startGuide(box) {
  const text = box.querySelector('textarea'), save = box.querySelector('button'), say = box.querySelector('output');
  let guide;
  try { guide = await readGuide(); } catch { say.textContent = 'The guide did not load. Reload the page.'; return; }
  let kept = guide.text, busy = false;
  text.value = kept;
  text.readOnly = !guide.canSave;
  save.hidden = !guide.canSave;
  if (!guide.canSave) { say.innerHTML = `This is the public site, so the guide can only be read here. <a href="${GITHUB}">Edit it on GitHub</a>, or run <code>npm run serve</code> and open this page there.`; return; }
  const changed = () => text.value !== kept;
  const show = () => { save.disabled = busy || !changed(); };
  say.textContent = `Editing ${FILE}.`;
  show();
  text.addEventListener('input', () => { say.textContent = changed() ? 'Changed, not saved yet.' : `Editing ${FILE}.`; show(); });
  const store = async () => {
    if (busy || !changed()) return;
    const sent = text.value;
    busy = true; show();
    const r = await saveGuide(sent, guide.version);
    if (r.ok) { kept = sent; guide.version = r.version; }
    say.textContent = r.ok && changed() ? 'Saved. You have typed more since then.' : r.say;
    busy = false; show();
  };
  save.addEventListener('click', store);
  text.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); store(); } });
  window.addEventListener('beforeunload', (e) => { if (changed()) e.preventDefault(); });
}
