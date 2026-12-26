import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readGuide, saveGuide } from './45-edit-the-guide.js';

const answer = (text, status = 200, headers = {}) => new Response(text, { status, headers });

test('the local server gives the guide with a version, and it can be saved', async () => {
  const g = await readGuide(async () => answer('rules', 200, { 'x-guide': 'can-save', etag: '"1"' }));
  assert.deepEqual(g, { text: 'rules', version: '"1"', canSave: true });
});
test('on the public site the guide can only be read, even when a missing page answers with the game', async () => {
  const g = await readGuide(async (url) => (url === '/guide' ? answer('<!doctype html>the game') : answer('rules')));
  assert.deepEqual(g, { text: 'rules', version: null, canSave: false });
});
test('a save says what happened, and a file changed elsewhere is not written over', async () => {
  let sent;
  const ok = await saveGuide('new', '"1"', async (url, how) => { sent = how; return answer('', 200, { etag: '"2"' }); });
  assert.equal(sent.method, 'PUT'); assert.equal(sent.headers['if-match'], '"1"'); assert.equal(sent.body, 'new');
  assert.ok(ok.ok && ok.version === '"2"' && /Saved/.test(ok.say));
  const old = await saveGuide('new', '"1"', async () => answer('', 412));
  assert.ok(!old.ok && /changed somewhere else/.test(old.say));
  assert.match((await saveGuide('new', '"1"', async () => { throw new Error('gone'); })).say, /not answering/);
});
