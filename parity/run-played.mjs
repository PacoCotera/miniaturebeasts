// Runs every played test (parity/play-*.mjs) in headless Chromium, one process each, and prints a line a test: PASS or FAIL with the exit code and the last line it printed.
// usage: node parity/run-played.mjs [name-part ...]     only the tests whose name holds one of the parts (none: all). Exit code 1 when any test fails.
// MB_V8_DIR=<folder>: also collects each test's browser coverage (tools/played-coverage-hook.mjs, read by
// tools/check-coverage-played.mjs).
// Needs the reference tree (REF_TREE, default .scratch/refx) for the tests that play the reference beside the rewrite, and PW_DIR (the folder with node_modules/playwright).
// A test that needs a recording or a save of his names it below; a test whose input is missing is reported as FAIL (no input), never skipped.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = mkdtempSync(join(tmpdir(), 'played-'));
const REP = (n) => join(ROOT, 'parity/replays', n);
const TESTS = [
  ['play-4', [OUT + '/p4']],
  ['play-6', [OUT + '/p6']],
  ['play-7', [OUT + '/p7']],
  ['play-9d', [OUT + '/p9d']],
  ['play-9e', [REP('dock-s1-c196-loop.json')]],
  ['play-10', []],
  ['play-11b', []],
  ['play-arrows', []],
  ['play-bake-all', []],
  ['play-day-2', [REP('day-s1-c196-loop.json'), OUT + '/pd2']],
  ['play-dock-key', []],
  ['play-hold', []],
  ['play-loikas-5', [REP('loikas-s1-c196-walk.json')]],
  ['play-names', []],
];
// With MB_V8_DIR set (tools/check-coverage-played.mjs sets it) each test also writes the pages' JS coverage there.
const hook = process.env.MB_V8_DIR ? ['--import', join(ROOT, 'tools/played-coverage-hook.mjs')] : [];
const parts = process.argv.slice(2);
let failed = 0;
for (const [name, args] of TESTS) {
  if (parts.length && !parts.some((p) => name.includes(p))) continue;
  const file = join(ROOT, 'parity', name + '.mjs');
  if (!existsSync(file)) { console.log(`FAIL ${name}: no such file`); failed += 1; continue; }
  const r = spawnSync('node', [...hook, file, ...args], { encoding: 'utf8', timeout: 600000, cwd: ROOT });
  const text = (r.stdout || '') + (r.stderr || '');
  const lines = text.trim().split('\n');
  const ok = r.status === 0;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (exit ${r.status}): ${lines[lines.length - 1].slice(0, 160)}`);
}
process.exitCode = failed ? 1 : 0;
