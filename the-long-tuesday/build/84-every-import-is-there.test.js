import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// The files that start the game run only in a browser, so no other test loads them: a name one file asks another for, and does not get, stops the
// whole game from opening.
const root = fileURLToPath(new URL('..', import.meta.url));
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (/^(dist|node_modules|narration|\..*)$/.test(e.name) ? [] : files(join(dir, e.name))) : /\.m?js$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []));
const namesIn = (list) => list.replace(/\/\/.*$/gm, '').split(',').map((n) => n.trim()).filter(Boolean);
function exportsOf(text) {
  const out = new Set([...text.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)].map((m) => m[1]));
  for (const m of text.matchAll(/^export\s+(?:const|let|var)\s+([^;{[]*;)/gm)) for (const n of m[1].matchAll(/(?:^|,\s*)([\w$]+)\s*=(?![=>])/g)) out.add(n[1]);
  for (const m of text.matchAll(/^export\s+(?:const|let|var)\s*\{([^}]*)\}/gm)) for (const n of namesIn(m[1])) out.add(n.split(/[:=]/).at(n.includes(':') ? 1 : 0).trim());
  for (const m of text.matchAll(/(?:^|[;}])\s*export\s*\{([^}]*)\}/gm)) for (const n of namesIn(m[1])) out.add(n.split(/\s+as\s+/).at(-1));
  if (/^export\s+default/m.test(text)) out.add('default');
  return out;
}
test('every name a file imports from another is there', () => {
  const missing = [];
  let seen = 0;
  for (const f of files(root)) {
    for (const [, list, from] of readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm)) {
      const there = join(dirname(f), from);
      if (!existsSync(there)) { missing.push(`${relative(root, f)}: no file ${from}`); continue; }
      const text = readFileSync(there, 'utf8'), has = exportsOf(text);
      if (/^export\s*\*/m.test(text)) continue;
      for (const n of namesIn(list).map((x) => x.split(/\s+as\s+/)[0])) { seen++; if (!has.has(n)) missing.push(`${relative(root, f)}: ${from} has no ${n}`); }
    }
  }
  assert.ok(seen > 200, `only ${seen} names were looked at`);
  assert.deepEqual(missing, []);
});
