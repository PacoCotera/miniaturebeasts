// The gate row for line coverage by layer. It runs no test: it reads THE RESULT the nightly tools/coverage-run.sh wrote
// (tools/coverage-result.mjs), and for main and platform the played result of tools/check-coverage-played.mjs. It is red when
// the unit result is missing or older than 36 hours, or a layer is more than HALF_POINT under its floor in
// tools/coverage-floor.json (a layer with no floor is red too). With no played result, or one older than 36 hours,
// main and platform read 'not run' with their unit numbers and are held to no floor.
// The half point is for lines only some runs reach (a timing-dependent branch).
// usage: node tools/check-coverage.mjs [result file]        the row; the file defaults to the nightly's
//        node tools/check-coverage.mjs --write-floor        raises each layer's floor to the result's percent, never lowers;
//                                                           only from a rebased tree
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { played_result_path, result_path } from './coverage-result.mjs';
import { require_rebased } from './rebased-tree.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const floor_file = join(root, 'tools/coverage-floor.json');
const HALF_POINT = 0.5;
const MAX_AGE_HOURS = 36;

const read_json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const fail = (message) => { console.log(message); process.exit(1); };

// Main and platform are browser glue that node's unit run cannot reach: their lines are counted from the played tests
// (tools/check-coverage-played.mjs), every other layer from the unit tests.
const PLAYED_LAYERS = ['main', 'platform'];

const writing = process.argv[2] === '--write-floor';
const path = writing || process.argv[2] === undefined ? result_path(root) : process.argv[2];

let result;
try { result = read_json(path); } catch { fail('check-coverage: no coverage result at ' + path + ': run tools/coverage-run.sh'); }
// The played lane is a nightly of its own (8 minutes). A machine where it has not run, or whose result is older than
// MAX_AGE_HOURS, shows main and platform as 'not run' with their unit numbers and holds them to no floor; it never turns the gate red.
let played = null;
try { played = read_json(played_result_path(root)); } catch { /* not run on this machine */ }
const played_age = played ? (Date.now() - Date.parse(played.time)) / 3600000 : Infinity;
const played_ran = played !== null && played_age <= MAX_AGE_HOURS;
if (played_ran) for (const layer of PLAYED_LAYERS) result.layers[layer] = played.layers[layer];
const oldest = played_ran ? Math.min(Date.parse(result.time), Date.parse(played.time)) : Date.parse(result.time);
const hours = (Date.now() - oldest) / 3600000;
const age = Math.floor(hours);
const where = 'unit result of commit ' + result.commit.slice(0, 9)
  + (played_ran ? ', played result of commit ' + played.commit.slice(0, 9) : ', played lane not run')
  + ', the older ' + age + ' hours old';

if (writing) {
  if (!played_ran) fail('check-coverage: no fresh played result to write a floor from: run tools/check-coverage-played.mjs');
  require_rebased(floor_file);
  let floor = {};
  try { floor = read_json(floor_file); } catch { /* no floor yet: this makes it */ }
  for (const [layer, got] of Object.entries(result.layers)) floor[layer] = Math.max(floor[layer] ?? 0, got.percent);
  writeFileSync(floor_file, JSON.stringify(floor, null, 1) + '\n');
  console.log('check-coverage: floor written from the ' + where);
  process.exit(0);
}

const floor = read_json(floor_file);
if (hours > MAX_AGE_HOURS) {
  fail('check-coverage: a coverage result is ' + age + ' hours old: run tools/coverage-run.sh and tools/check-coverage-played.mjs');
}
const red = [];
for (const [layer, got] of Object.entries(result.layers)) {
  const need = floor[layer];
  if (!played_ran && PLAYED_LAYERS.includes(layer)) {
    console.log(layer + ' ' + got.percent + '% (unit lines), played lane not run: no floor held');
    continue;
  }
  const state = need === undefined ? 'no floor' : got.percent < need - HALF_POINT ? 'UNDER' : 'ok';
  if (state !== 'ok') red.push(layer);
  console.log((state === 'ok' ? '' : 'RATCHET: ') + layer + ' ' + got.percent + '%, floor ' + (need ?? 'none') + ' (' + state + ')');
}
console.log('check-coverage: ' + Object.keys(result.layers).length + ' layers, ' + where);
process.exit(red.length > 0 ? 1 : 0);
