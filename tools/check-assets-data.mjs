// Row 27 of docs/maintainability.md (section 7.5): the sound table, each words file and each font has a row in assets/data.json saying
// where it came from, how it was made and which check compares it with its origin. What the row finds: the sound table
// (src/data/effects.mjs), the words files (the rule of runs/rewrite-architect-20/count-assets.mjs: every src/data/*words.mjs and
// src/data/loika-names.mjs), the font files (spike/src/ref_font*.c) and src/data/ref-type.mjs, the widths the same baker writes.
// It fails on a file with no row, a row whose file is not there or whose sha256 is not the file's, a row with a field missing, a `check`
// that is not one of tools/check-words-parity.mjs's, and, where the old game's repository is, a `path` that is not a file of it at the
// pinned commit. The three lists of the floor file (`data_origin_not_found`, `data_check_none`, `type_licence_not_found`) name the rows
// that lack the thing; a row not on its list that lacks it fails, so they only fall.
// usage: node tools/check-assets.mjs --row 27 [--write-floor | --write-hashes]
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { PARITY_CHECKS } from './check-words-parity.mjs';

export const DATA_FILE = 'assets/data.json';
export const LISTS = ['data_origin_not_found', 'data_check_none', 'type_licence_not_found'];
const [LIST_ORIGIN, LIST_CHECK, LIST_LICENCE] = LISTS;
const NOT_FOUND = 'not found';
const KINDS = ['sound', 'words', 'type'];
const REQUIRED = ['name', 'file', 'sha256', 'origin', 'made', 'check'];
const HOW = ' (docs/assets.md, row 27)';

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const named = (folder, pattern) => (existsSync(folder) ? readdirSync(folder).filter((file) => pattern.test(file)).sort() : []);

// The files row 27 finds, as paths from the root: the sound table, the words files, the font files and the type's widths.
export function data_files(root) {
  const words = named(join(root, 'src', 'data'), /(words\.mjs|^loika-names\.mjs)$/).map((file) => 'src/data/' + file);
  const fonts = named(join(root, 'spike', 'src'), /^ref_font.*\.c$/).map((file) => 'spike/src/' + file);
  return { sound: ['src/data/effects.mjs'], words, type: [...fonts, 'src/data/ref-type.mjs'] };
}

const kind_of = (row) => String(row.name).split('/')[0];
const paths_of = (row) => [].concat(row.path ?? []).filter((one) => one !== '');

// What each kind of row must also say: [does the row need it, what it lacks as words].
const NEEDS = [
  [(row) => row.origin === 'game' && paths_of(row).length === 0, 'has origin game and no `path`'],
  [(row) => row.origin === 'ours' && !row.given_by, 'has origin ours and no `given_by` (the brief or decision that gave the words)'],
  [(row) => kind_of(row) === 'type' && !row.licence, 'has no `licence` (a font\'s is never empty: `not found` puts it on the floor list)'],
  [(row) => !KINDS.includes(kind_of(row)), 'has a name that does not start with sound/, words/ or type/'],
];

// The faults of the row itself, as words: a field missing, an origin that is no origin, a check that does not exist.
function row_faults(row, origins) {
  const faults = REQUIRED.filter((field) => !row[field]).map((field) => 'has no `' + field + '`');
  faults.push(...NEEDS.filter(([needs]) => needs(row)).map(([, why]) => why));
  const known = [...Object.keys(origins), 'ours', NOT_FOUND];
  if (row.origin && !known.includes(row.origin)) {
    faults.push('has origin "' + row.origin + '", not a key of assets/origins.json, `ours` or `not found`');
  }
  const scripts = PARITY_CHECKS.map((one) => one.script);
  const unknown = String(row.check ?? 'none').split(', ').filter((one) => one !== 'none' && !scripts.includes(one));
  return [...faults, ...unknown.map((one) => 'names check "' + one + '", which is not one of tools/check-words-parity.mjs')];
}

// The rows' own state: where an origin, a check or a licence is missing, the name of the list it must be on.
function lacks(row) {
  return {
    [LIST_ORIGIN]: row.origin === NOT_FOUND,
    [LIST_CHECK]: row.check === 'none',
    [LIST_LICENCE]: kind_of(row) === 'type' && row.licence === NOT_FOUND,
  };
}

// Rows of a file that is not there or whose hash is not the file's, and files with no row.
function file_failures(root, rows, files) {
  const failures = [];
  for (const row of rows) {
    const where = row.name + ': ';
    const file = join(root, String(row.file));
    if (!existsSync(file)) failures.push(where + 'the file ' + row.file + ' is not there: remove the row or move it' + HOW);
    else if (sha256(file) !== row.sha256) {
      failures.push(where + row.file + ' changed and its sha256 did not: node tools/check-assets.mjs --row 27 --write-hashes' + HOW);
    }
  }
  const rowed = new Set(rows.map((row) => row.file));
  for (const file of Object.values(files).flat().filter((one) => !rowed.has(one))) {
    failures.push(file + ' has no row in ' + DATA_FILE + ': add one (docs/assets.md, row 27)');
  }
  return failures;
}

// Row 27 against the floor file: the lists keep the names that still lack, a name that lacks and is not listed fails.
function list_failures(rows, floor) {
  const failures = [];
  const drop = {};
  for (const list of LISTS) {
    const listed = floor[list] ?? [];
    const lacking = rows.filter((row) => lacks(row)[list]).map((row) => row.name);
    for (const name of lacking.filter((one) => !listed.includes(one))) {
      failures.push(name + ' lacks what ' + list + ' counts and is not on the list: give it, never add to the list' + HOW);
    }
    drop[list] = listed.filter((name) => !lacking.includes(name));
  }
  return { failures, drop };
}

// The files of the old game's repository at its pinned commit (one listing, not a call a file), as a Set; null where the repository is
// not here or the listing fails.
function game_files(game_dir, commit) {
  if (!existsSync(join(game_dir, '.git'))) return null;
  try {
    const listing = execFileSync('git', ['-C', game_dir, 'ls-tree', '-r', '--name-only', commit], { encoding: 'utf8', maxBuffer: 1 << 28 });
    return new Set(listing.split('\n'));
  } catch { return null; }
}

// The `path` of each row of origin game, found at the pin: { failures, checked } (checked is 0 where the repository is not here).
function origin_failures(rows, origins, game_dir) {
  const files = origins.game === undefined ? null : game_files(game_dir, origins.game.commit);
  const pairs = rows.filter((row) => row.origin === 'game').flatMap((row) => paths_of(row).map((path) => ({ name: row.name, path })));
  if (files === null) return { failures: [], checked: 0 };
  const lost = pairs.filter(({ path }) => !files.has(path));
  const failures = lost.map(({ name, path }) => {
    return name + ': `path` ' + path + ' is not a file of the old game at ' + origins.game.commit.slice(0, 7) + HOW;
  });
  return { failures, checked: pairs.length };
}

// The failures and counts of row 27 under `root`; `floor` is the floor file's text, `game_dir` the old game's repository.
export function data_check(root, floor, game_dir) {
  const file = join(root, DATA_FILE);
  if (!existsSync(file)) return { failures: [DATA_FILE + ' is not there' + HOW], rows: [], counts: {}, drop: {}, origin: { checked: 0 } };
  const rows = JSON.parse(readFileSync(file, 'utf8')).rows;
  const origins = JSON.parse(readFileSync(join(root, 'assets', 'origins.json'), 'utf8'));
  const lists = list_failures(rows, floor);
  const origin = origin_failures(rows, origins, game_dir);
  const faults = rows.flatMap((row) => row_faults(row, origins).map((why) => (row.name ?? '?') + ' ' + why + HOW));
  const failures = [...faults, ...file_failures(root, rows, data_files(root)), ...lists.failures, ...origin.failures];
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, rows.filter((row) => kind_of(row) === kind).length]));
  return { failures, rows, counts, drop: lists.drop, origin };
}

// The lines under the failures: the rows by kind, what is on each list against the floor, the origin half.
export function data_lines(result, floor) {
  const { counts, rows, origin } = result;
  const word_rows = rows.filter((row) => kind_of(row) === 'words');
  const checked = word_rows.filter((row) => row.check !== 'none').length;
  const origin_text = origin.checked > 0 ? origin.checked + ' paths found at the pin'
    : 'SKIPPED: the old game\'s repository is not here (set MB_ORIGIN_GAME)';
  const lack_text = ([list, what]) => {
    return what + ' ' + rows.filter((row) => lacks(row)[list]).length + ' (floor ' + (floor[list] ?? []).length + ')';
  };
  return [
    'check-assets data: ' + rows.length + ' rows (sound ' + counts.sound + ', words ' + counts.words + ', type ' + counts.type + '); '
      + checked + ' of ' + word_rows.length + ' words files have a check; origin half: ' + origin_text,
    'check-assets data floor: ' + [[LIST_ORIGIN, 'origin not found'], [LIST_CHECK, 'no check'], [LIST_LICENCE, 'font licence not found']]
      .map(lack_text).join(', '),
  ];
}

// --write-hashes: each row's sha256 becomes its file's. The only command that changes a hash; a row whose file is not there is left.
export function write_hashes(root) {
  const file = join(root, DATA_FILE);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  for (const row of data.rows) if (existsSync(join(root, row.file))) row.sha256 = sha256(join(root, row.file));
  writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
}
