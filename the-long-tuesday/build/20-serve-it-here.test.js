import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The real server beside a tiny site and a stand-in for one of the site's functions, so nothing outside this computer is asked.
test('npm run serve: /admin goes to /admin/, /api/ is answered by the site\'s own function, and nothing outside dist is served', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'running-story-serve-'));
  for (const d of ['build', 'dist/admin', 'functions/api', 'story']) mkdirSync(join(root, d), { recursive: true });
  copyFileSync(fileURLToPath(new URL('./20-serve-it-here.js', import.meta.url)), join(root, 'build', '20-serve-it-here.js'));
  writeFileSync(join(root, 'package.json'), '{"type":"module"}');
  writeFileSync(join(root, 'secret.txt'), 'secret');
  const guideFile = join(root, 'story', 'HOW-TO-WRITE.md');
  writeFileSync(guideFile, 'the guide');
  writeFileSync(join(root, 'dist', 'index.html'), 'the game');
  writeFileSync(join(root, 'dist', 'admin', 'index.html'), 'the admin page');
  writeFileSync(join(root, 'functions', 'api', 'hello.js'), "export const onRequestGet = ({ request, deps }) => new Response(new URL(request.url).searchParams.get('q') + typeof deps.cache.match, { status: 201, headers: { 'x-from': 'function' } });");
  const port = 20000 + (process.pid % 20000);
  const server = spawn(process.execPath, [join(root, 'build', '20-serve-it-here.js'), String(port)], { env: { ...process.env, PORT: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => server.kill());
  await new Promise((ready, failed) => { server.stdout.once('data', ready); server.once('exit', () => failed(new Error('the server stopped'))); });
  const get = (path) => fetch(`http://localhost:${port}${path}`, { redirect: 'manual' });
  const admin = await get('/admin?a=1');
  assert.equal(admin.status, 308); assert.equal(admin.headers.get('location'), '/admin/?a=1');
  assert.equal(await (await get('/admin/')).text(), 'the admin page');
  assert.equal(await (await get('/')).text(), 'the game');
  const api = await get('/api/hello?q=hi');
  assert.equal(api.status, 201); assert.equal(api.headers.get('x-from'), 'function'); assert.equal(await api.text(), 'hifunction');
  // The writing guide: read and saved from this computer's own page, and by nothing else.
  const guide = await get('/guide');
  assert.equal(guide.headers.get('x-guide'), 'can-save'); assert.equal(await guide.text(), 'the guide');
  const put = (body, version, origin = `http://localhost:${port}`) => fetch(`http://localhost:${port}/guide`, { method: 'PUT', headers: { 'if-match': version, origin }, body });
  const saved = await put('better rules', guide.headers.get('etag'));
  assert.equal(saved.status, 200); assert.equal(readFileSync(guideFile, 'utf8'), 'better rules');
  assert.equal((await put('from an old page', guide.headers.get('etag'))).status, 412, 'the file changed since that page was opened');
  assert.equal((await put('from another site', saved.headers.get('etag'), 'https://example.org')).status, 403);
  assert.equal((await put('  ', saved.headers.get('etag'))).status, 400);
  assert.equal(readFileSync(guideFile, 'utf8'), 'better rules');
  for (const path of ['/api/nothing', '/none.html', '/..%2fsecret.txt', '/%2e%2e/secret.txt']) assert.equal((await get(path)).status, 404, path);
});
