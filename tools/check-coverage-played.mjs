// Runs the played tests (parity/run-played.mjs: headless Chromium, keys, saves, the Call, the map, a night) with the
// browser's JS coverage on, and writes THE PLAYED RESULT that the gate row tools/check-coverage.mjs reads for main and
// platform, the browser glue that node's unit run cannot reach (the standard's row 13).
// It takes about 8 minutes, so it is a lane of its own beside the nightly unit coverage, not a row of the gate.
// A test that fails still counts what it ran: the result lists each test's PASS or FAIL and is written whole, and the
// exit code is 1 when any test failed (named on stderr) or when no coverage was written at all; the nightly line's
// watchdog reads that code.
// usage: node tools/check-coverage-played.mjs                  run the tests, write the result
//        node tools/check-coverage-played.mjs --from <folder>  read the V8 dumps already in the folder, run nothing
// Needs PW_DIR (the folder with node_modules/playwright), the reference tree and the Station stage the played tests need
// (made by tools/worktree-ready.sh and the stage scripts the played tests name).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RESULT_DIR, played_missed_path, played_result_path } from './coverage-result.mjs';
import { failed_tests, played_lines } from './coverage-played.mjs';

const root = new URL('..', import.meta.url).pathname;
const from = process.argv[2] === '--from' ? process.argv[3] : undefined;
const dir = from ?? mkdtempSync(join(tmpdir(), 'v8-played-'));
const start = Date.now();
let tests = [];
if (from === undefined) {
  const env = { ...process.env, MB_V8_DIR: dir };
  const run = spawnSync('node', [join(root, 'parity/run-played.mjs')], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  tests = (run.stdout ?? '').split('\n').filter((line) => /^(PASS|FAIL) /.test(line));
  console.log(tests.join('\n'));
}
if (readdirSync(dir).length === 0) {
  console.log('check-coverage-played: the played tests wrote no coverage (is PW_DIR set?)');
  process.exit(1);
}
const { layers, missed } = played_lines(dir);
if (from === undefined) rmSync(dir, { recursive: true });
const result = {
  commit: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  time: new Date().toISOString(),
  node: process.version,
  seconds: Math.round((Date.now() - start) / 1000),
  tests,
  layers: { main: layers.main, platform: layers.platform },
};
mkdirSync(RESULT_DIR, { recursive: true });
writeFileSync(played_result_path(root), JSON.stringify(result, null, 1) + '\n');
writeFileSync(played_missed_path(root), JSON.stringify(missed, null, 1) + '\n');
for (const [layer, got] of Object.entries(result.layers)) {
  console.log(layer + ' ' + got.percent + '% (' + got.covered + ' of ' + got.total + ' code lines)');
}
console.log('check-coverage-played: result written to ' + played_result_path(root));
console.log('check-coverage-played: lines no played path reaches: ' + played_missed_path(root));
const failed = failed_tests(tests);
if (failed.length > 0) {
  console.error('check-coverage-played: played tests failed: ' + failed.join(', '));
  process.exitCode = 1;
}
