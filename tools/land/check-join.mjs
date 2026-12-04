// The join's checker (rewrite-land-join-1-3): the land the port baked against the land of the reference's baker,
// read from the two folders; neither is made here.
//   node tools/land/check-join.mjs [--from <land version>] [seed ...]      the land in force (src/data/sets.mjs SET_LAND_VERSION) against
//   --from (default f901589-2); every seed of the set with none named
// Every place file of a seed: every key equal to the one in the older folder, but `mbplaceSha256` and `mbplaceBytes`, which the
// new land does not hold (the bytes are not made).
// Then each seed's folder: it holds realm.json, creatures.json, places/, stones.json, roam.json and stats.json; realm, creatures and
// roam (copied) and stones (made again from the new
// places) equal the older folder's byte for byte.
// Prints "join: N of N seeds, N of N places equal", the files' line and the first difference of each seed that has one; exit code 1 on any.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../../src/data/sets.mjs';
import { canon } from '../canon.mjs';

const LAND = new URL('../../baked/land/', import.meta.url).pathname;
const GONE_KEYS = ['mbplaceSha256', 'mbplaceBytes'];
const SEED_FILES = ['realm.json', 'creatures.json', 'places', 'stones.json', 'roam.json', 'stats.json'];
const SAME_BYTES = ['realm.json', 'creatures.json', 'roam.json', 'stones.json'];

function args(argv) {
  const run = { from: 'f901589-2', seeds: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--from') run.from = argv[++i];
    else run.seeds.push(Number(argv[i]));
  }
  if (run.seeds.length === 0) run.seeds = SET_SEEDS.slice();
  return run;
}

const count = (number) => number.toLocaleString('en-US');

// The place file's lines (one top-level key to a line) but the keys that went.
function lines_of(path) {
  return readFileSync(path, 'utf8').split('\n').filter((line) => !GONE_KEYS.some((key) => line.startsWith('"' + key + '"')));
}

// The first key whose value differs, read as data (the order of a record's fields does not count), or null.
function first_key(before, after) {
  const was = JSON.parse(before.join('\n'));
  const now = JSON.parse(after.join('\n'));
  for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) if (canon(was[key]) !== canon(now[key])) return key;
  return null;
}

// null when the place file of the new land holds the older one's keys, else what differs.
function place_diff(oldPath, newPath) {
  const before = lines_of(oldPath);
  const after = lines_of(newPath);
  if (before.length === after.length && before.every((line, i) => line === after[i])) return null;
  try {
    return first_key(before, after) || 'order of the lines';
  } catch (error) {
    return 'unreadable file: ' + String(error.message).slice(0, 60);
  }
}

function seed_places(oldDir, newDir) {
  const names = readdirSync(join(oldDir, 'places')).filter((name) => name.endsWith('.json')).sort();
  const have = new Set(existsSync(join(newDir, 'places')) ? readdirSync(join(newDir, 'places')) : []);
  const out = { places: names.length, equal: 0, first: null };
  for (const name of names) {
    const why = have.has(name) ? place_diff(join(oldDir, 'places', name), join(newDir, 'places', name)) : 'no file';
    if (why === null) out.equal++;
    else if (out.first === null) out.first = name + ': ' + why;
  }
  return out;
}

// What the seed's folder lacks of the six, and which copied or remade files are not the older folder's bytes.
function seed_files(oldDir, newDir) {
  const lacks = SEED_FILES.filter((name) => !existsSync(join(newDir, name)));
  const differs = SAME_BYTES.filter((name) => !lacks.includes(name)
    && Buffer.compare(readFileSync(join(oldDir, name)), readFileSync(join(newDir, name))) !== 0);
  return { lacks, differs };
}

function main() {
  const run = args(process.argv.slice(2));
  const tally = { seeds: 0, places: 0, equal: 0, whole: 0, bytes: 0, bad: [] };
  for (const seed of run.seeds) {
    const oldDir = join(LAND, run.from, 'seeds', String(seed));
    const newDir = join(LAND, SET_LAND_VERSION, 'seeds', String(seed));
    const placed = seed_places(oldDir, newDir);
    const filed = seed_files(oldDir, newDir);
    tally.places += placed.places;
    tally.equal += placed.equal;
    if (placed.equal === placed.places) tally.seeds++;
    else tally.bad.push('seed ' + seed + ' place ' + placed.first);
    if (filed.lacks.length === 0) tally.whole++;
    else tally.bad.push('seed ' + seed + ' lacks ' + filed.lacks.join(', '));
    if (filed.differs.length === 0) tally.bytes++;
    else tally.bad.push('seed ' + seed + ' not the bytes of ' + run.from + ': ' + filed.differs.join(', '));
  }
  console.log(`join: ${tally.seeds} of ${run.seeds.length} seeds, ${count(tally.equal)} of ${count(tally.places)} places equal`);
  console.log(`join files: ${tally.whole} of ${run.seeds.length} seeds hold all six (${SEED_FILES.join(', ')}); `
    + `${tally.bytes} of ${run.seeds.length} have ${SAME_BYTES.join(', ')} equal to ${run.from}'s byte for byte`);
  for (const line of tally.bad.slice(0, 10)) console.log('DIFF  ' + line);
  if (tally.bad.length > 0) process.exit(1);
}

main();
