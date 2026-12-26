// npm run serve: look at dist/ on this computer, at http://localhost:8787. It answers /api/ too, with the same functions Cloudflare runs.
// It also reads and saves the writing guide for /admin, for a browser on this same computer only.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '..', 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.m4a': 'audio/mp4' };
const port = Number(process.env.PORT || process.argv[2] || 8787);

// Stands in for Cloudflare's cache until the server stops.
const kept = new Map();
const cache = { match: async (k) => kept.get(k.url)?.clone(), put: async (k, r) => { if (kept.size >= 200) kept.delete(kept.keys().next().value); kept.set(k.url, r); } };

async function answer(name, url) {
  const file = new URL(`../functions/api/${name}.js`, import.meta.url);
  const { onRequestGet } = await import(`${file.href}?v=${(await stat(file)).mtimeMs}`); // changed since: read again
  return onRequestGet({ request: new Request(new URL(url, `http://localhost:${port}`)), deps: { cache } });
}

// The writing guide. Only a page this server gave out, open on this computer, may read or save it; other devices and other sites may not.
const guide = join(here, '..', 'story', 'HOW-TO-WRITE.md');
const MOST_BYTES = 500000;
const versionOf = (bytes) => `"${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}"`;
const home = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
function fromHere(req) {
  const near = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && home.includes(`http://${req.headers.host}`);
  return near && (req.method === 'GET' || req.headers.origin === `http://${req.headers.host}`);
}
async function answerGuide(req, res) {
  const say = (status, text = '', headers = {}) => { res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...headers }); res.end(text); };
  if (!fromHere(req)) return say(403, 'only from this computer');
  const now = await readFile(guide);
  if (req.method === 'GET') return say(200, now, { 'x-guide': 'can-save', etag: versionOf(now) });
  if (req.method !== 'PUT') return say(405, 'read or save only');
  const parts = [];
  let size = 0;
  for await (const part of req) { size += part.length; if (size > MOST_BYTES) return say(413, 'too long', { connection: 'close' }); parts.push(part); }
  const text = Buffer.concat(parts);
  if (!text.toString().trim()) return say(400, 'the guide would be empty');
  // Somebody may have changed the file in an editor since the page read it.
  if (req.headers['if-match'] !== versionOf(await readFile(guide))) return say(412, 'the file has changed');
  await writeFile(guide, text);
  return say(200, 'saved', { etag: versionOf(text) });
}

// Pages open during npm run dev, told when the game has been built again.
const watching = new Set();
export const tellPages = () => { for (const res of watching) res.write('event: built\ndata: now\n\n'); };

createServer(async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://x');
    if (pathname === '/live') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(': open\n\n'); watching.add(res); req.on('close', () => watching.delete(res));
      return;
    }
    if (pathname === '/guide') { await answerGuide(req, res); return; }
    const api = /^\/api\/([a-z]+)$/.exec(pathname);
    if (api) {
      const r = await answer(api[1], req.url);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    const path = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
    // A folder without its last slash goes to the one with it, as on Cloudflare: /admin to /admin/.
    if (!path.endsWith('/') && (await stat(join(dist, path))).isDirectory()) { res.writeHead(308, { location: `${path}/${search}` }); res.end(); return; }
    const name = path.endsWith('/') ? path + 'index.html' : path;
    const file = await readFile(join(dist, name));
    res.writeHead(200, { 'content-type': types[extname(name)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(file);
  } catch {
    if (res.headersSent) { res.end(); return; }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
