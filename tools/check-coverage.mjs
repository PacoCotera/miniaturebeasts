// The gate row for line coverage by layer. It runs no test: it reads THE RESULT the nightly tools/coverage-run.sh wrote
// (tools/coverage-result.mjs) and is red when the result is missing, older than 36 hours, or a layer is more than HALF_POINT
// under its floor in tools/coverage-floor.json (a layer with no floor is red too).
// The half point is for lines only some runs reach (a timing-dependent branch).
// usage: node tools/check-coverage.mjs [result file]        the row; the file defaults to the nightly's
//        node tools/check-coverage.mjs --write-floor        raises each layer's floor to the result's percent, never lowers;
//                                                           only from a rebased tree
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { result_path } from './coverage-result.mjs';
import { require_rebased } from './rebased-tree.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const floor_file = join(root, 'tools/coverage-floor.json');
const HALF_POINT = 0.5;
const MAX_AGE_HOURS = 36;

const read_json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const fail = (message) => { console.log(message); process.exit(1); };

const writing = process.argv[2] === '--write-floor';
const path = writing || process.argv[2] === undefined ? result_path(root) : process.argv[2];

let result;
try { result = read_json(path); } catch { fail('check-coverage: no coverage result at ' + path + ': run tools/coverage-run.sh'); }
const hours = (Date.now() - Date.parse(result.time)) / 3600000;
const age = Math.floor(hours);
const where = 'result of commit ' + result.commit.slice(0, 9) + ', ' + age + ' hours old';

if (writing) {
  require_rebased(floor_file);
  let floor = {};
  try { floor = read_json(floor_file); } catch { /* no floor yet: this makes it */ }
  for (const [layer, got] of Object.entries(result.layers)) floor[layer] = Math.max(floor[layer] ?? 0, got.percent);
  writeFileSync(floor_file, JSON.stringify(floor, null, 1) + '\n');
  console.log('check-coverage: floor written from the ' + where);
  process.exit(0);
}

const floor = read_json(floor_file);
if (hours > MAX_AGE_HOURS) fail('check-coverage: the nightly coverage result is ' + age + ' hours old: run tools/coverage-run.sh');
const red = [];
for (const [layer, got] of Object.entries(result.layers)) {
  const need = floor[layer];
  const state = need === undefined ? 'no floor' : got.percent < need - HALF_POINT ? 'UNDER' : 'ok';
  if (state !== 'ok') red.push(layer);
  console.log((state === 'ok' ? '' : 'RATCHET: ') + layer + ' ' + got.percent + '%, floor ' + (need ?? 'none') + ' (' + state + ')');
}
console.log('check-coverage: ' + Object.keys(result.layers).length + ' layers, ' + where);
process.exit(red.length > 0 ? 1 : 0);
