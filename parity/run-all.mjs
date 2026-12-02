// Runs every tracked replay in parity/replays through the checker of its step, one process each, and prints a line a replay and the passes and fails.
// usage: node parity/run-all.mjs [--played] [name-part ...]  (--played: then every played test, parity/run-played.mjs)   only the replays whose file name holds one of the parts (none: all). Exit code 1 when any replay fails or has no checker.
// Other jobs: run it before every push, `node parity/run-all.mjs` (all) or with the parts of the replays of the module touched (`night`, `slab`, `loikas`, ...); a failure prints the checker's own words.
// A replay a checker cannot play (the browser's) is listed under SKIPPED with its why, and is not counted.
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
// The baked place each cell is played in (the places of seed 1 the replays were recorded on).
const PLACE = { 29: 'g7-45-41', 163: 'g7-35-50', 195: 'g7-35-52', 196: 'g7-36-52', 197: 'g7-37-52', 200: 'g7-40-52', 211: 'g7-35-53' };
// The file name's start -> the checker, and whether it takes the baked place first.
const BY_STEP = [
  ['walk-', 'check-core.mjs', 1],
  ['stone-', 'check-core-stone.mjs', 1],
  ['call-', 'check-core-1c.mjs', 1],
  ['day-', 'check-core-2.mjs', 1],
  ['expedition-', 'check-core-3.mjs', 0],
  ['acts-', 'check-core-3.mjs', 0],
  ['slab-', 'check-core-4.mjs', 1],
  ['loikas-', 'check-core-5.mjs', 1],
  ['night-', 'check-core-6.mjs', 1],
  ['end-night-', 'check-core-6.mjs', 1],
  ['end-', 'check-core-7.mjs', 0],
];
// Replays the page plays, not a core checker: parity/play-9e.mjs (the staged Station) and the page's slab journey.
const BROWSER = [['dock-', 'played in the browser by parity/play-9e.mjs'], ['slab-s1-c211-journey', 'the page plays it, no core checker']];

const played = process.argv.includes('--played');   // after the replays, the played tests too (parity/run-played.mjs: headless Chromium, minutes)
const parts = process.argv.slice(2).filter((a) => a !== '--played');
const listed = spawnSync('git', ['-C', ROOT, 'ls-files', 'parity/replays'], { encoding: 'utf8' });
const files = listed.stdout.split('\n').filter((f) => f.endsWith('.json') && (parts.length === 0 || parts.some((p) => f.includes(p)))).sort();

let pass = 0;
let fail = 0;
const skipped = [];
const failed = [];
for (const rel of files) {
  const name = basename(rel);
  const why = BROWSER.find(([start]) => name.startsWith(start));
  if (why) { skipped.push(`${name}: ${why[1]}`); continue; }
  const row = [...BY_STEP].sort((a, b) => b[0].length - a[0].length).find(([start]) => name.startsWith(start));
  const cell = /-c(\d+)/.exec(name);
  if (!row || (row[2] && !(cell && PLACE[cell[1]]))) { fail += 1; failed.push(name); console.log(`FAIL ${name}: no checker or no place for it in parity/run-all.mjs`); continue; }
  const args = ['parity/' + row[1]];
  if (row[2]) args.push(`baked/places/${PLACE[cell[1]]}.json`);
  args.push(rel);
  const run = spawnSync('node', args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ALL: '1' } });
  if (run.status === 0) { pass += 1; console.log(`pass ${name}`); continue; }
  fail += 1;
  failed.push(name);
  const said = (run.stderr + run.stdout).split('\n').filter((l) => l.trim() !== '').slice(0, 3).map((l) => l.slice(0, 240)).join(' | ');
  console.log(`FAIL ${name} (${row[1]}): ${said}`);
}
for (const s of skipped) console.log(`SKIPPED ${s}`);
console.log(`${pass} of ${pass + fail} replays pass, ${fail} fail, ${skipped.length} skipped`);
if (failed.length > 0) console.log('failed: ' + failed.join(' '));
let played_status = 0;
if (played) played_status = spawnSync('node', ['parity/run-played.mjs'], { cwd: ROOT, stdio: 'inherit' }).status;
process.exit(fail > 0 || played_status !== 0 ? 1 : 0);
