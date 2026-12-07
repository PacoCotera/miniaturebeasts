// Rows 21 and 24 of docs/maintainability.md (section 7.5): every entry of every art pack has one row in its manifest, and every row's name
// fits the grammar. The manifest is assets/<pack>/manifest.json; docs/assets.md says how a row is written and added. It reads no picture
// and no other repository.
// Row 21: each entry of each pack in baked/pack/ has exactly one row, whose kind, w, h, dx and dy are the pack directory's; a row with no
// entry fails too. The floor tools/assets-floor.json keeps `entries_without_source`, the rows with no `from`; it only falls.
// Row 24: every name (an entry's, and a source's) is `pack/name[_state][_dir][_size][_frame][_colours]` (name_error below, the one place
// the grammar is written), its pack is the manifest's, no name is used twice, and no two names differ only by `-` and `_`.
// The palette's source (assets/walk/palette.json): its ranges cover the 256 numbers, each once (palette_check below).
// Row 23 (no second copy): the files of baked/ that tools/art-pack.mjs reads are the list `art_pack_reads_outside_assets` of the floor file
// (art_pack_reads below); a new name fails, a name no longer read leaves the list.
// Rows 22 and 25 are in tools/check-assets-sources.mjs (its header says what they read): every source is its row's file, and no bake script
// opens a picture but those on the floor's list. Their lists are in the floor file beside the count of entries without a source.
// usage: node tools/check-assets.mjs [--write-floor]
//        node tools/check-assets.mjs --rows <pack>     (the rows a pack's directory gives for entries that have none)
// MB_ORIGIN_GAME: where the old game's repository is, for the origin half of row 22 (default: this repo itself).
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack_new, pack_open, pack_pic } from '../src/store/pack.mjs';
import { PACK_NAME, PACK_EXT } from '../src/data/pack-file.mjs';
import { CARD_NAMES } from '../src/data/cards.mjs';
import { require_rebased } from './rebased-tree.mjs';
import { sources_check, readers_check, ORIGIN_SKIPPED } from './check-assets-sources.mjs';

const GAME_ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const GAME_REPOSITORY = GAME_ROOT;   // the old game's history is this repo's own (tag js-final)
const FLOOR_FILE = join(GAME_ROOT, 'tools', 'assets-floor.json');
const MANIFEST_FORMAT = 1;
const LIST_OUTSIDE = 'art_pack_reads_outside_assets';
const FIELD = /^([a-z][a-z0-9]*|[0-9]+|[0-9]+px)(-[a-z0-9]+)*$/;
const DIRS = ['up', 'down', 'left', 'right', 'n', 'e', 's', 'w'];
const PICTURE_FIELDS = ['w', 'h', 'dx', 'dy'];
const PALETTE_NUMBERS = 256;
const HOW = ' (docs/assets.md; node tools/check-assets.mjs --rows <pack> prints the rows a pack lacks)';
// The fields a name may end in, in the order they are taken off the end: the colours of the picture before it,
// a frame, a size, a direction.
const TAILS = [
  (field) => field === 'colours',
  (field) => /^[0-9]+$/.test(field),
  (field) => /^[0-9]+px$/.test(field),
  (field) => DIRS.includes(field),
];

// The fields of a name are lower-case letters and digits, the words of a field joined by `-`; the name field starts with a letter.
function fields_error(fields) {
  if (!fields.every((field) => FIELD.test(field))) {
    return 'a field is not lower-case letters and digits, words joined by "-" (fields are joined by "_")';
  }
  return /^[a-z]/.test(fields[0]) ? null : 'the name field (the first) must start with a letter';
}

// After the name come at most a state, then the tails in their order.
function order_error(fields) {
  const left = [...fields];
  for (const is_tail of TAILS) if (left.length > 1 && is_tail(left[left.length - 1])) left.pop();
  if (left.length > 2) return 'more than name, state, direction, size, frame in that order (' + left.join('_') + ')';
  const misplaced = left.length === 2 && TAILS.some((is_tail) => is_tail(left[1]));
  return misplaced ? 'direction, size, frame and colours go in that order after the state' : null;
}

// Why `name` is not a name of a picture or table of `pack`, or null when it is: pack/name[_state][_dir][_size][_frame][_colours]; the
// direction one of DIRS, the size a number and `px`, the frame a number from 0, `colours` the table of the picture before it.
export function name_error(name, pack) {
  if (typeof name !== 'string' || !name.startsWith(pack + '/')) return 'the name does not start with "' + pack + '/"';
  const fields = name.slice(pack.length + 1).split('_');
  return fields_error(fields) ?? order_error(fields);
}

// The entries of the pack file `file`, as its directory gives them: [{ entry, kind, w, h, dx, dy }], or null when it
// is not a pack of `family`.
export function pack_directory(file, family) {
  const pack = pack_new();
  if (pack_open(Uint8Array.from(readFileSync(file)), family, pack) !== 0) return null;
  const entries = [];
  for (let entry = 0; entry < pack.entry_n; entry++) {
    const pic = { width: 0, height: 0, dx: 0, dy: 0 };
    if (pack_pic(pack, entry, pic) === 0) entries.push({ entry, kind: 'picture', w: pic.width, h: pic.height, dx: pic.dx, dy: pic.dy });
    else entries.push({ entry, kind: 'table' });
  }
  return entries;
}

// The packs in `root`/baked/pack in family order: [{ pack, entries }]; a file that is not a pack of its name has entries null.
function packs_of(root) {
  const folder = join(root, 'baked', 'pack');
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(PACK_EXT)) : [];
  return files.map((file) => file.slice(0, -PACK_EXT.length))
    .map((pack) => ({ pack, family: PACK_NAME.indexOf(pack) }))
    .filter((one) => one.family > 0)
    .sort((one, other) => one.family - other.family)
    .map((one) => ({ pack: one.pack, entries: pack_directory(join(folder, one.pack + PACK_EXT), one.family) }));
}

// The manifest of `pack`: { manifest, failures }; manifest is null when it cannot be read or is not a manifest of this pack.
function manifest_of(root, pack) {
  const file = join(root, 'assets', pack, 'manifest.json');
  const shape = '{ "format": 1, "pack": "' + pack + '", "sources": [], "entries": [] }';
  if (!existsSync(file)) {
    return { manifest: null, failures: [pack + ': no assets/' + pack + '/manifest.json: make it as docs/assets.md says' + HOW] };
  }
  let manifest = null;
  try { manifest = JSON.parse(readFileSync(file, 'utf8')); } catch { manifest = null; }
  const sound = manifest !== null && manifest.format === MANIFEST_FORMAT && manifest.pack === pack
    && Array.isArray(manifest.entries) && Array.isArray(manifest.sources);
  if (!sound) return { manifest: null, failures: [pack + ': assets/' + pack + '/manifest.json is not JSON of the shape ' + shape] };
  return { manifest, failures: [] };
}

// What differs between a row and the directory's entry, as words (a table has no w, h, dx or dy).
function row_differs(row, entry) {
  const fields = entry.kind === 'picture' ? ['kind', ...PICTURE_FIELDS] : ['kind'];
  const wrong = fields.filter((field) => row[field] !== entry[field])
    .map((field) => field + ' is ' + row[field] + ', the pack says ' + entry[field]);
  if (entry.kind === 'table') for (const field of PICTURE_FIELDS) if (row[field] !== undefined) wrong.push(field + ' on a table');
  return wrong;
}

// Row 21 for one pack: the rows, one for each entry, with the directory's numbers.
function entries_check(pack, entries, rows) {
  const failures = [];
  const by_entry = new Map();
  for (const row of rows) {
    if (by_entry.has(row.entry)) failures.push(pack + ': entry ' + row.entry + ' has two rows: keep one');
    by_entry.set(row.entry, row);
  }
  for (const entry of entries) {
    const row = by_entry.get(entry.entry);
    const where = pack + ': entry ' + entry.entry;
    if (row === undefined) failures.push(where + ' (' + entry.kind + ') has no row: add one to assets/' + pack + '/manifest.json' + HOW);
    else for (const why of row_differs(row, entry)) failures.push(where + ' ' + why + ': the row says what the pack does' + HOW);
  }
  for (const row of rows) {
    const has_entry = entries.some((entry) => entry.entry === row.entry);
    if (!has_entry) failures.push(pack + ': a row for entry ' + row.entry + ', which the pack does not have: remove it');
  }
  return failures;
}

// Row 24 over every name read: the grammar, the pack, no name twice, no two names that differ only by `-` and `_`.
function names_check(named) {
  const failures = [];
  const seen = new Map();
  for (const { pack, where, name } of named) {
    const why = name_error(name, pack);
    if (why !== null) failures.push(pack + ': ' + where + ' name "' + name + '": ' + why + ' (docs/assets.md, the names)');
    if (typeof name !== 'string') continue;
    const same = name.replaceAll('-', '_');
    if (!seen.has(same)) seen.set(same, name);
    else failures.push(pack + ': ' + where + ' name "' + name + '" is also "' + seen.get(same) + '" (or only "-" and "_" differ)');
  }
  return failures;
}

// Reads every pack and its manifest under `root`: the failures of rows 21, 22, 24 and 25 and the counts the last lines give. `floor` is the
// floor file's text (the lists of rows 22 and 25), `dirs` the origins' repositories ({ game: path }); with none the origin half is skipped.
export function check_assets(root, { floor = {}, dirs = {} } = {}) {
  const failures = [];
  const named = [];
  const source_named = [];
  const packs = [];
  const counts = { packs: 0, entries: 0, rows: 0, no_source: 0 };
  for (const { pack, entries } of packs_of(root)) {
    counts.packs += 1;
    if (entries === null) { failures.push(pack + ': baked/pack/' + pack + PACK_EXT + ' is not a pack of that name'); continue; }
    counts.entries += entries.length;
    const found = manifest_of(root, pack);
    failures.push(...found.failures);
    if (found.manifest === null) continue;
    const rows = found.manifest.entries;
    counts.rows += rows.length;
    counts.no_source += rows.filter((row) => row.from === undefined && row.by === undefined).length;
    failures.push(...entries_check(pack, entries, rows));
    for (const row of rows) named.push({ pack, where: 'entry ' + row.entry, name: row.name });
    for (const row of found.manifest.sources) source_named.push({ pack, where: 'source ' + row.file, name: row.name });
    packs.push({ pack, sources: found.manifest.sources });
  }
  failures.push(...names_check(named), ...names_check(source_named));
  const sources = sources_check(root, packs, floor, dirs);
  const readers = readers_check(root, floor);
  const outside = outside_check(root, floor);
  failures.push(...sources.failures, ...readers.failures, ...outside.failures, ...palette_check(root));
  return { failures, counts, drop: { ...sources.drop, ...readers.drop, ...outside.drop }, sources, readers, outside };
}

// The rows a pack's directory gives for entries that have none, as text to paste into its manifest; the name is left empty for the person.
export function rows_missing(root, pack) {
  const family = PACK_NAME.indexOf(pack);
  const file = join(root, 'baked', 'pack', pack + PACK_EXT);
  const entries = family > 0 && existsSync(file) ? pack_directory(file, family) : null;
  if (entries === null) return null;
  const found = manifest_of(root, pack);
  const have = new Set(found.manifest === null ? [] : found.manifest.entries.map((row) => row.entry));
  const sizes = (entry) => (entry.kind === 'picture' ? PICTURE_FIELDS.map((field) => ', "' + field + '": ' + entry[field]).join('') : '');
  return entries.filter((entry) => !have.has(entry.entry))
    .map((entry) => '{ "entry": ' + entry.entry + ', "name": "", "kind": "' + entry.kind + '"' + sizes(entry) + ' }');
}

// The lines under the count: row 22's (the origin half or its SKIPPED line) and row 25's.
function row_lines(result, floor) {
  const { sources, readers, outside } = result;
  const origin = sources.origin.skipped ? ORIGIN_SKIPPED : sources.origin.checked + ' rows read against the origin\'s objects';
  const listed = (floor.bake_scripts_that_open_a_picture ?? []).length;
  console.log('check-assets sources: ' + sources.files + ' rows, every file is its row\'s; origin half: ' + origin);
  console.log('check-assets readers: ' + readers.count + ' bake scripts open a picture (floor ' + listed + ')');
  const kept = (floor[LIST_OUTSIDE] ?? []).length;
  console.log('check-assets outside: tools/art-pack.mjs reads ' + outside.count + ' files outside assets/ (floor ' + kept + ')');
}

// What the floor file can drop: a lower count of entries without a source, and the names of its lists that no longer need to be on them.
function lowerable(result, floor) {
  const lists = Object.values(result.drop).some((names) => names.length > 0);
  return lists || (floor.entries_without_source !== undefined && result.counts.no_source < floor.entries_without_source);
}

// The last lines: the failures first, then the counts against the floor. Returns the exit code.
function report(result, floor) {
  const { failures, counts } = result;
  const known = floor ?? {};
  const kept = known.entries_without_source;
  const rose = kept !== undefined && counts.no_source > kept;
  for (const line of failures) console.log('FAIL ' + line);
  if (rose) console.log('FAIL ' + rise_text(kept, counts));
  console.log(count_text(counts, kept));
  row_lines(result, known);
  const bad = failures.length > 0 || rose;
  if (!bad && lowerable(result, known)) console.log('lower the floor with --write-floor in the same commit');
  return kept === undefined || bad ? 1 : 0;
}

const rise_text = (kept, counts) => 'entries with no source rose from ' + kept + ' to ' + counts.no_source
  + ': give the new rows their `from` (docs/assets.md); the floor never rises';

// The count line; `kept` is the floor's count, undefined when the floor file is missing.
function count_text(counts, kept) {
  const floor_text = kept === undefined ? 'missing: node tools/check-assets.mjs --write-floor' : kept;
  return 'check-assets: ' + counts.packs + ' packs, ' + counts.entries + ' entries, ' + counts.rows + ' rows, '
    + counts.no_source + ' entries with no source (floor ' + floor_text + ')';
}

// --write-floor: the floor takes today's count when it is lower (or the file is new), and each list loses the names that no
// longer need it; it never rises.
function write_floor(result, floor) {
  const now = result.counts.no_source;
  if (floor !== null && now > floor.entries_without_source) {
    console.log('REFUSED: entries with no source (' + now + ') are above the floor (' + floor.entries_without_source
      + '); the floor never rises');
    return 1;
  }
  require_rebased(FLOOR_FILE);
  const kept = { entries_without_source: now };
  for (const [list, dropped] of Object.entries(result.drop)) kept[list] = (floor?.[list] ?? []).filter((name) => !dropped.includes(name));
  writeFileSync(FLOOR_FILE, JSON.stringify(kept, null, 1) + '\n');
  console.log('floor written: ' + FLOOR_FILE + ' (' + now + ')');
  return 0;
}

// Row 23, no second copy of a picture: the files of baked/ that tools/art-pack.mjs reads, as 'baked/<name>', sorted. They are the
// literal names it gives its json() and bytes() readers and the three cards' files; a read of any other shape is a failure of its own,
// as the list could not name it. null when the root has no tools/art-pack.mjs.
export function art_pack_reads(root) {
  const file = join(root, 'tools', 'art-pack.mjs');
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8');
  const named = [...text.matchAll(/\b(?:json|bytes)\('([^']+)'\)/g)].map((one) => one[1]);
  const cards = text.includes("bytes('cards/' + name + '.bin')") ? CARD_NAMES.map((name) => 'cards/' + name + '.bin') : [];
  const calls = [...text.matchAll(/\b(?:json|bytes)\((?!name\))/g)].length;
  const names = [...new Set([...named, ...cards])].map((name) => 'baked/' + name).sort();
  return { names, unnamed: calls - named.length - (cards.length > 0 ? 1 : 0) };
}

// Row 23 against the floor's list: { failures, drop, count }; a name read that is not on the list fails, a name on it that
// is no longer read leaves it.
export function outside_check(root, floor) {
  const found = art_pack_reads(root);
  if (found === null) return { failures: [], drop: { [LIST_OUTSIDE]: [] }, count: 0 };
  const listed = floor[LIST_OUTSIDE] ?? [];
  const failures = found.names.filter((name) => !listed.includes(name)).map((name) => 'tools/art-pack.mjs reads ' + name
    + ', which is not on ' + LIST_OUTSIDE + ' of tools/assets-floor.json: a picture is read from assets/ through its manifest'
    + ' (docs/assets.md); only the lead adds a name');
  if (found.unnamed > 0) {
    failures.push('tools/art-pack.mjs reads ' + found.unnamed + ' file(s) in a way row 23 cannot name: '
      + 'json(\'<name>\'), bytes(\'<name>\')');
  }
  return { failures, drop: { [LIST_OUTSIDE]: listed.filter((name) => !found.names.includes(name)) }, count: found.names.length };
}

// The palette's source (assets/walk/palette.json) says what each range of its 256 numbers is for and who may write there: every range has
// a name, a `for` and a `writer`, and the ranges cover 0 to 255, each number in one range (a number nobody can place is in a range named
// `not placed`, never left out). The failures; none where the tree has no palette source.
const PALETTE_FILE = 'assets/walk/palette.json';
const KINDS_FILE = 'assets/creature/tables.json';
const range_numbers = (range) => range.spans.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, k) => first + k));
const listed = (why, list) => (list.length > 0 ? [PALETTE_FILE + ': ' + why + ': ' + list.join(', ')] : []);

// The numbers the kinds' colours take are those of the `kinds` range: the creature table source says them (`palette-extra_at`).
function kinds_range_failures(root, ranges) {
  const file = join(root, KINDS_FILE);
  const kinds = ranges.find((range) => range.name === 'kinds');
  if (!existsSync(file) || kinds === undefined) return [];
  const taken = JSON.parse(readFileSync(file, 'utf8')).tables['creature/palette-extra_at'].sort((one, other) => one - other).join();
  const said = range_numbers(kinds).sort((one, other) => one - other).join();
  if (taken === said) return [];
  return [PALETTE_FILE + ' range "kinds" is ' + said + '; the numbers the kinds\' colours take (' + KINDS_FILE + ') are ' + taken];
}

export function palette_check(root) {
  if (!existsSync(join(root, PALETTE_FILE))) return [];
  const { ranges } = JSON.parse(readFileSync(join(root, PALETTE_FILE), 'utf8'));
  const unsaid = ranges.flatMap((range) => ['name', 'for', 'writer'].filter((field) => !range[field])
    .map((field) => PALETTE_FILE + ' range "' + range.name + '" has no `' + field + '`'));
  const names_of = new Map();
  for (const range of ranges) {
    for (const number of range_numbers(range)) names_of.set(number, [...(names_of.get(number) ?? []), range.name]);
  }
  const all = Array.from({ length: PALETTE_NUMBERS }, (_, number) => number);
  const twice = [...names_of].filter(([, names]) => names.length > 1).map(([number, names]) => number + ' (' + names.join(' and ') + ')');
  return [...unsaid, ...kinds_range_failures(root, ranges),
    ...listed('numbers in no range (a number nobody can place goes in "not placed")', all.filter((number) => !names_of.has(number))),
    ...listed('numbers in two ranges', twice),
    ...listed('numbers outside 0 to 255', [...names_of.keys()].filter((number) => !all.includes(number)))];
}

// The old game's repository: MB_ORIGIN_GAME, else this repo itself (its history holds the old game).
// A path not there makes the origin half print SKIPPED.
const origin_dirs = () => ({ game: process.env.MB_ORIGIN_GAME ?? GAME_REPOSITORY });

// The packs of `root` that are packs, each with its manifest's rows: what row 26 (tools/check-assets-reads.mjs) reads.
export function packs_with_rows(root) {
  return packs_of(root).filter((one) => one.entries !== null)
    .map((one) => ({ ...one, rows: manifest_of(root, one.pack).manifest?.entries ?? [] }));
}

// Row 26: the loaders run on the packs, the failures and counts.
async function row_26(args) {
  const { reads_check, reads_lines, reads_floor } = await import('./check-assets-reads.mjs');
  const floor = existsSync(FLOOR_FILE) ? JSON.parse(readFileSync(FLOOR_FILE, 'utf8')) : {};
  const packs = packs_with_rows(GAME_ROOT);
  const result = await reads_check(GAME_ROOT, packs, floor);
  for (const line of result.failures) console.log('FAIL ' + line);
  for (const line of reads_lines(result)) console.log(line);
  if (args.includes('--write-floor') && result.failures.length === 0) {
    require_rebased(FLOOR_FILE);
    writeFileSync(FLOOR_FILE, JSON.stringify(reads_floor(floor, result), null, 1) + '\n');
    console.log('floor written: ' + FLOOR_FILE);
  }
  return result.failures.length > 0 ? 1 : 0;
}

function main(args) {
  if (args[0] === '--rows') {
    const rows = args[1] === undefined ? null : rows_missing(GAME_ROOT, args[1]);
    if (rows === null) { console.log('usage: node tools/check-assets.mjs --rows <pack>   (a pack of baked/pack/)'); return 1; }
    for (const row of rows) console.log(row + ',');
    return 0;
  }
  const floor = existsSync(FLOOR_FILE) ? JSON.parse(readFileSync(FLOOR_FILE, 'utf8')) : null;
  const result = check_assets(GAME_ROOT, { floor: floor ?? {}, dirs: origin_dirs() });
  if (args.includes('--write-floor') && result.failures.length === 0) return write_floor(result, floor);
  return report(result, floor);
}

// Row 27: the rows of assets/data.json against the files, the floor's lists and (where it is) the old game's repository. --write-hashes
// is the one command that updates a row's sha256 after its file was edited; --write-floor drops the names a list no longer needs.
async function row_27(args) {
  const { data_check, data_lines, write_hashes, LISTS } = await import('./check-assets-data.mjs');
  if (args.includes('--write-hashes')) { write_hashes(GAME_ROOT); console.log('hashes written: assets/data.json'); return 0; }
  const floor = existsSync(FLOOR_FILE) ? JSON.parse(readFileSync(FLOOR_FILE, 'utf8')) : {};
  const result = data_check(GAME_ROOT, floor, origin_dirs().game);
  for (const line of result.failures) console.log('FAIL ' + line);
  for (const line of data_lines(result, floor)) console.log(line);
  if (args.includes('--write-floor') && result.failures.length === 0) {
    require_rebased(FLOOR_FILE);
    const kept = { ...floor };
    for (const list of LISTS) kept[list] = (floor[list] ?? []).filter((name) => !result.drop[list].includes(name));
    writeFileSync(FLOOR_FILE, JSON.stringify(kept, null, 1) + '\n');
    console.log('floor written: ' + FLOOR_FILE);
  }
  return result.failures.length > 0 ? 1 : 0;
}

// `--row 26` and `--row 27` are those rows alone (26 runs the loaders, 27 reads the rows of assets/data.json); anything
// else is rows 21 to 25.
const ROWS = { 26: row_26, 27: row_27 };
const run = (args) => (args[0] === '--row' && ROWS[args[1]] !== undefined ? ROWS[args[1]](args) : main(args));

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await run(process.argv.slice(2)));
