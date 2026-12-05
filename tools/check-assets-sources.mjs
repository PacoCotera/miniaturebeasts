// Rows 22 and 25 of docs/maintainability.md (section 7.5): the half of tools/check-assets.mjs about the source pictures.
// Row 22, every source is the file its row says. On every machine: each row has all its fields (`licence` never empty), its file is in
// assets/<pack>/ and hashes to the row's sha256, and no file lies in assets/ without a row. Where the origin is found (the path in
// MB_ORIGIN_GAME, else the old game's repository where the dev host keeps it; the objects are read through git at the pinned commit,
// never a checkout): the object at the row's `path` hashes to the row's sha256, and the signed list at that commit holds that hash
// under the row's `sign`. Elsewhere the half prints ORIGIN_SKIPPED, never a silent pass and never red.
// A row of a file made from one object of the origin (the tile set's atlases, from its binary) has `path_sha256`, the object's hash: the
// object is held to it, and the file to `sha256`; the signed list at the pin holds the object's picture pieces, not the file made
// from them.
// A row `cut from a still` of the reference's page has no `path` (the still is kept nowhere) and no object to hash; its sign is `pending`
// until the art director signs its hash.
// A row whose sign is `none` or `pending`, or whose `made`, `desk` or `sign` is `not recorded`, is on `sources_without_record` of the
// floor file by name; a source the signed list at the pin does not hold (signed by the art director after it) is on
// `sources_signed_after_pin`. A name leaves a list when its row is whole; none joins a list but by the lead.
// Row 25, no picture read but through the manifest. A bake script of tools/ or parity/ (bake-*.mjs, .py, .sh) "opens a picture" when
// its text matches OPENS_A_PICTURE below: a `.png` file name, `Image.open`, `decodePNG`, `png_read`, `PROP_ART` or `STONE_ART`, a
// comment included (a script that only names a picture in a comment stays on the list until the word goes). The scripts that do so
// today are the list `bake_scripts_that_open_a_picture` of the floor file; a script not on it fails, one that no longer matches leaves.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const SOURCE_FIELDS = ['name', 'file', 'sha256', 'origin', 'path', 'made', 'desk', 'sign', 'licence'];
export const ORIGIN_SKIPPED = 'SKIPPED: the origin is not here (set MB_ORIGIN_GAME)';
const NOT_RECORDED = 'not recorded';
const NO_SIGN = 'none';
const PENDING_SIGN = 'pending';   // a piece cut from the reference's still that the art director has not signed by its hash yet
const CUT_FROM_A_STILL = 'cut from a still';   // no file of the origin to point at: the still is kept nowhere, so such a row has no `path`
const OPENS_A_PICTURE = /\.png|Image\.open|decodePNG|png_read|PROP_ART|STONE_ART/;
const BAKE_SCRIPT = /^bake-.*\.(mjs|py|sh)$/;
const HOW = ' (docs/assets.md, how a source is added)';
const LIST_GAPS = 'sources_without_record';
const LIST_AFTER_PIN = 'sources_signed_after_pin';
const LIST_READERS = 'bake_scripts_that_open_a_picture';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
// A git hook sets GIT_DIR and its kin for the repository it runs in; the origin is another repository, so they are left out.
const clean_env = () => Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
const GIT_OPTIONS = { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], env: clean_env() };
const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], GIT_OPTIONS);

// The fields of a row that are missing or empty, and an origin that is not a key of origins.json.
function fields_failures(pack, row, origins) {
  const where = pack + ': source "' + row.name + '"';
  const needed = SOURCE_FIELDS.filter((field) => field !== 'path' || row.made !== CUT_FROM_A_STILL);
  const bad = needed.filter((field) => typeof row[field] !== 'string' || row[field] === '');
  if (bad.length > 0) {
    return [where + ' has no ' + bad.join(', ') + ': every field is text and none is empty (licence: `ours` or its name)' + HOW];
  }
  if (row.path_sha256 !== undefined && !/^[0-9a-f]{64}$/.test(row.path_sha256)) {
    return [where + ' path_sha256 is not a sha256 (64 hex digits)'];
  }
  return Object.hasOwn(origins, row.origin) ? [] : [where + ' origin "' + row.origin + '" is not a key of assets/origins.json'];
}

// The file of a row: in assets/<pack>/, not a path, and its bytes are the row's sha256.
function file_failures(root, pack, row) {
  const where = pack + ': source "' + row.name + '" file ' + row.file;
  if (typeof row.file !== 'string' || row.file.includes('/')) return [];
  const path = join(root, 'assets', pack, row.file);
  if (!existsSync(path)) return [where + ' is not in assets/' + pack + '/'];
  if (sha256(readFileSync(path)) === row.sha256) return [];
  return [where + ' is not the bytes of its sha256 ' + row.sha256 + ': a source is never edited here; bring the origin\'s again' + HOW];
}

// A file in assets/<pack>/ that no row names.
function unlisted_failures(root, packs) {
  const failures = [];
  for (const { pack, sources } of packs) {
    const folder = join(root, 'assets', pack);
    const named = new Set(sources.map((row) => row.file));
    const files = existsSync(folder) ? readdirSync(folder).filter((file) => file !== 'manifest.json') : [];
    for (const file of files.filter((one) => !named.has(one))) {
      failures.push(pack + ': assets/' + pack + '/' + file + ' has no row in the manifest\'s sources: add one or remove the file' + HOW);
    }
  }
  return failures;
}

// A file of assets/ itself that is not origins.json or data.json (the rows of row 27: tools/check-assets-data.mjs).
function loose_failures(root) {
  const top = existsSync(join(root, 'assets')) ? readdirSync(join(root, 'assets'), { withFileTypes: true }) : [];
  return top.filter((one) => one.isFile() && one.name !== 'origins.json' && one.name !== 'data.json')
    .map((one) => 'assets/' + one.name + ' is a file of no pack: put it in its pack\'s folder with a row' + HOW);
}

// A row with no sign or a value that is not recorded: it has to be on the floor's list by name.
export const has_gap = (row) => [NO_SIGN, PENDING_SIGN].includes(row.sign) || [row.made, row.desk, row.sign].includes(NOT_RECORDED);

// Row 22 on every machine: the fields, the files, the files without a row, and the floor's list of rows with a gap.
function local_half(root, packs, origins, floor) {
  const failures = [...unlisted_failures(root, packs), ...loose_failures(root)];
  for (const { pack, sources } of packs) {
    for (const row of sources) failures.push(...fields_failures(pack, row, origins), ...file_failures(root, pack, row));
  }
  const gaps = packs.flatMap(({ sources }) => sources.filter(has_gap).map((row) => row.name));
  const listed = floor[LIST_GAPS] ?? [];
  for (const name of gaps.filter((one) => !listed.includes(one))) {
    failures.push('source "' + name + '" has no sign or a value not recorded and is not on ' + LIST_GAPS
      + ' of tools/assets-floor.json: ask the desk for its line; only the lead adds a name');
  }
  return { failures, drop: listed.filter((name) => !gaps.includes(name)) };
}

// The signed list at the pin: sha256 -> the ids that hold it.
function signed_ids(dir, origin) {
  const list = JSON.parse(git(dir, ['show', origin.commit + ':' + origin.signed_list]).toString('utf8')).signed;
  const ids = new Map();
  for (const row of list) ids.set(row.sha256, [...(ids.get(row.sha256) ?? []), row.id]);
  return ids;
}

// One row against the origin: its object's bytes, and its sign against the signed list.
function origin_row_failures(dir, origin, ids, floor, row) {
  const where = 'source "' + row.name + '"';
  if (row.path === undefined) return [];
  let bytes;
  try { bytes = git(dir, ['cat-file', 'blob', origin.commit + ':' + row.path]); } catch {
    return [where + ' path ' + row.path + ' is not in the origin at ' + origin.commit.slice(0, 9)];
  }
  if (sha256(bytes) !== (row.path_sha256 ?? row.sha256)) return [where + ' differs from the origin\'s object at ' + row.path];
  // A file made from the object (`path_sha256` is its hash) is not on the origin's signed list: its sign is the art director's row.
  if (row.path_sha256 !== undefined) return [];
  const held = ids.get(row.sha256);
  if (held === undefined) {
    const after_pin = (floor[LIST_AFTER_PIN] ?? []).includes(row.name);
    return after_pin || row.sign === NO_SIGN ? [] : [where + ' is not on the signed list at the pin, nor on ' + LIST_AFTER_PIN];
  }
  return held.includes(row.sign) ? [] : [where + ' sign ' + row.sign + ' is not the list\'s: its hash is signed as ' + held.join(', ')];
}

// The signed list of an origin found in `dir`, or null where it is not there.
function signed_ids_or_null(dir, origin) {
  if (dir === null) return null;
  try { return signed_ids(dir, origin); } catch { return null; }
}

// Row 22 where the origin is: the rows of each origin that has a repository and a signed list.
function origin_half(packs, origins, dirs, floor) {
  const failures = [];
  const after_pin = floor[LIST_AFTER_PIN] ?? [];
  const counts = { checked: 0, skipped: false };
  let drop = [];
  for (const [key, origin] of Object.entries(origins).filter(([, one]) => one.signed_list !== undefined)) {
    const dir = dirs[key] ?? null;
    const ids = signed_ids_or_null(dir, origin);
    if (ids === null) { counts.skipped = true; continue; }
    const rows = packs.flatMap(({ sources }) => sources).filter((row) => row.origin === key);
    for (const row of rows) failures.push(...origin_row_failures(dir, origin, ids, floor, row));
    drop = drop.concat(rows.filter((row) => ids.has(row.sha256) && after_pin.includes(row.name)).map((row) => row.name));
    counts.checked += rows.length;
  }
  return { failures, counts, drop };
}

// Row 22: { failures, drop, origin: { checked, skipped }, files }. `packs` is [{ pack, sources }], `dirs` the origins' repositories
// ({ game: path }); `drop` the names a floor list can lose.
export function sources_check(root, packs, floor, dirs) {
  const origins_file = join(root, 'assets', 'origins.json');
  const origins = existsSync(origins_file) ? JSON.parse(readFileSync(origins_file, 'utf8')) : {};
  const local = local_half(root, packs, origins, floor);
  const half = origin_half(packs, origins, dirs, floor);
  const files = packs.reduce((sum, { sources }) => sum + sources.length, 0);
  const drop = { [LIST_GAPS]: local.drop, [LIST_AFTER_PIN]: half.drop };
  return { failures: [...local.failures, ...half.failures], drop, origin: half.counts, files };
}

// Row 25: the bake scripts of tools/ and parity/ that open a picture, as 'folder/name', sorted.
export function scripts_opening_pictures(root) {
  const found = [];
  for (const folder of ['tools', 'parity']) {
    const names = existsSync(join(root, folder)) ? readdirSync(join(root, folder)).filter((file) => BAKE_SCRIPT.test(file)) : [];
    for (const name of names) if (OPENS_A_PICTURE.test(readFileSync(join(root, folder, name), 'utf8'))) found.push(folder + '/' + name);
  }
  return found.sort();
}

// Row 25 against the floor's list: { failures, drop, count }.
export function readers_check(root, floor) {
  const found = scripts_opening_pictures(root);
  const listed = floor[LIST_READERS] ?? [];
  const failures = found.filter((name) => !listed.includes(name)).map((name) => name + ' opens a picture and is not on '
    + LIST_READERS + ' of tools/assets-floor.json: read a picture through the manifest\'s reader (docs/assets.md);'
    + ' only the lead adds a name');
  return { failures, drop: { [LIST_READERS]: listed.filter((name) => !found.includes(name)) }, count: found.length };
}
