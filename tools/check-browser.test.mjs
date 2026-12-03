// Tests of tools/check-browser.mjs on a throw-away src tree: what it counts and what it must not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const check = new URL('./check-browser.mjs', import.meta.url).pathname;

function run(files) {
  const dir = mkdtempSync(join(tmpdir(), 'check-browser-')) + '/src/';
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  const out = spawnSync('node', [check, dir], { encoding: 'utf8' }).stdout;
  return Number(/^(\d+) browser reads/m.exec(out)[1]);
}

test('a read of the page, the clock or a timer outside platform/ is counted', () => {
  assert.equal(run({ 'a.mjs': 'const t = Date.now();\nconst e = document.getElementById("x");\n' }), 2);
});

test('platform/, comments, tests and import paths are not counted', () => {
  assert.equal(run({
    'platform/p.mjs': 'const t = Date.now();\n',
    'b.mjs': '// Date.now() is read in platform\n',
    'b.test.mjs': 'const t = Date.now();\n',
    'c.mjs': "import { win_new } from './levels-window.mjs';\n",
  }), 0);
});
