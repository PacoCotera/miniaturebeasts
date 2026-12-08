import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { name_error, check_assets, rows_missing, art_pack_reads, outside_check, palette_check } from './check-assets.mjs';
import { pack_write, pack_size } from '../src/land/pack-write.mjs';
import { PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_WALK } from '../src/data/pack-file.mjs';

const PICTURE = { kind: PACK_KIND_PICTURE, wide: 1, w: 2, h: 2, dx: 0, dy: 0, numbers: [1, 2, 3, 4] };
const TABLE = { kind: PACK_KIND_TABLE, wide: 1, w: 0, h: 0, dx: 0, dy: 0, numbers: [7, 8, 9] };
const ROWS = [
  { entry: 0, name: 'walk/palette', kind: 'table' },
  { entry: 1, name: 'walk/pawn_step_down_0', kind: 'picture', w: 2, h: 2, dx: 0, dy: 0 },
];

// A temp tree with a walk pack of a table and a 2 x 2 picture, and the manifest the test gives (or none).
function tree_with(rows) {
  const root = mkdtempSync(join(tmpdir(), 'check-assets-'));
  const entries = [TABLE, PICTURE];
  const bytes = new Uint8Array(pack_size(entries));
  assert.equal(pack_write(PACK_WALK, entries, bytes), 0);
  mkdirSync(join(root, 'baked', 'pack'), { recursive: true });
  writeFileSync(join(root, 'baked', 'pack', 'walk.pack'), bytes);
  if (rows !== null) {
    mkdirSync(join(root, 'assets', 'walk'), { recursive: true });
    writeFileSync(join(root, 'assets', 'walk', 'manifest.json'), JSON.stringify({ format: 1, pack: 'walk', sources: [], entries: rows }));
  }
  return root;
}

function failures_of(rows) {
  const root = tree_with(rows);
  const result = check_assets(root);
  rmSync(root, { recursive: true });
  return result;
}

test('the green control: every entry has its row and every name fits', () => {
  const { failures, counts } = failures_of(ROWS);
  assert.deepEqual(failures, []);
  assert.deepEqual(counts, { packs: 1, entries: 2, rows: 2, no_source: 2 });
});

test('a row with a from is a source the floor does not count', () => {
  const { counts } = failures_of([ROWS[0], { ...ROWS[1], from: 'walk/pawn_step_down_0' }]);
  assert.equal(counts.no_source, 1);
});

test('a table row made by our own code (`by`) is a source the floor does not count either', () => {
  const { counts } = failures_of([{ ...ROWS[0], by: 'a function' }, ROWS[1]]);
  assert.equal(counts.no_source, 1);
});

test('an entry without a row fails and says what to do', () => {
  const { failures } = failures_of([ROWS[0]]);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /walk: entry 1 \(picture\) has no row: add one to assets\/walk\/manifest\.json/);
  assert.match(failures[0], /docs\/assets\.md/);
});

test('a row whose width differs from the directory fails', () => {
  const { failures } = failures_of([ROWS[0], { ...ROWS[1], w: 3 }]);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /entry 1 w is 3, the pack says 2/);
});

test('a row for an entry the pack does not have, and a pack with no manifest, fail', () => {
  const extra = failures_of([...ROWS, { entry: 2, name: 'walk/extra', kind: 'table' }]).failures[0];
  assert.match(extra, /a row for entry 2, which the pack does not have/);
  assert.match(failures_of(null).failures[0], /no assets\/walk\/manifest\.json/);
});

test('a name with a capital fails', () => {
  const { failures } = failures_of([{ ...ROWS[0], name: 'walk/Palette' }, ROWS[1]]);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /name "walk\/Palette": a field is not lower-case/);
});

test('two names that differ only by "-" and "_" fail, and a name used twice', () => {
  const dash = failures_of([{ ...ROWS[0], name: 'walk/pawn-step' }, { ...ROWS[1], name: 'walk/pawn_step' }]).failures;
  assert.equal(dash.length, 1);
  assert.match(dash[0], /walk\/pawn_step" is also "walk\/pawn-step"/);
  assert.equal(failures_of([ROWS[0], { ...ROWS[1], name: 'walk/palette' }]).failures.length, 1);
});

test('the rows a pack lacks are printed with the name left empty', () => {
  const root = tree_with([ROWS[0]]);
  const rows = rows_missing(root, 'walk');
  rmSync(root, { recursive: true });
  assert.deepEqual(rows, ['{ "entry": 1, "name": "", "kind": "picture", "w": 2, "h": 2, "dx": 0, "dy": 0 }']);
});

test('the grammar: pack/name[_state][_dir][_size][_frame][_colours]', () => {
  const fits = ['walk/pawn_step_down_1', 'walk/pawn_creep_left', 'pieces/stone-small-b_warm_1', 'look/wind_n', 'mapmarks/flag_20px',
    'faces/day_dusk_28px', 'cards/card_night', 'light/table_lit-near', 'hud/grid_colours', 'probe/slot_0', 'faces/day_dusk_28px_colours',
    'tiles/sprite-w'];
  for (const name of fits) assert.equal(name_error(name, name.slice(0, name.indexOf('/'))), null, name);
});

test('the grammar refuses what is not in it', () => {
  const pack = 'walk';
  assert.notEqual(name_error('hud/grid', pack), null);
  assert.notEqual(name_error('walk/Pawn', pack), null);
  assert.notEqual(name_error('walk/pawn step', pack), null);
  assert.notEqual(name_error('walk/pawn__down', pack), null);
  assert.notEqual(name_error('walk/3', pack), null);
  assert.notEqual(name_error('walk/pawn_a_b_c', pack), null);
  assert.notEqual(name_error('walk/pawn_0_down', pack), null);
  assert.notEqual(name_error('walk/pawn_colours_down', pack), null);
  assert.notEqual(name_error('walk/pawn_down_left', pack), null);
  assert.notEqual(name_error('', pack), null);
  assert.notEqual(name_error(undefined, pack), null);
});

// A temp tree whose tools/art-pack.mjs is `text`.
function tree_reading(text) {
  const root = mkdtempSync(join(tmpdir(), 'check-assets-'));
  mkdirSync(join(root, 'tools'), { recursive: true });
  writeFileSync(join(root, 'tools', 'art-pack.mjs'), text);
  return root;
}

const READS = "const a = json('walk-art.json'); const b = bytes('veil-cover.bin'); const c = bytes('cards/' + name + '.bin');\n"
  + 'function json(name) { return name; }\n';
const LISTED = ['baked/cards/dawn.bin', 'baked/cards/dusk.bin', 'baked/cards/night.bin', 'baked/veil-cover.bin', 'baked/walk-art.json'];

test('row 23: the files art-pack reads outside assets/ are the names it gives its readers and the cards', () => {
  const root = tree_reading(READS);
  assert.deepEqual(art_pack_reads(root), { names: LISTED, unnamed: 0 });
  assert.deepEqual(outside_check(root, { art_pack_reads_outside_assets: LISTED }).failures, []);
  rmSync(root, { recursive: true });
});

test('row 23: a new name fails, and a name that is no longer read leaves the list', () => {
  const root = tree_reading(READS + "const d = json('pieces-art.json');\n");
  const added = outside_check(root, { art_pack_reads_outside_assets: LISTED });
  assert.equal(added.failures.length, 1);
  assert.match(added.failures[0], /reads baked\/pieces-art\.json, which is not on art_pack_reads_outside_assets/);
  const kept = outside_check(tree_reading(READS), { art_pack_reads_outside_assets: [...LISTED, 'baked/gone.json'] });
  assert.deepEqual(kept.drop, { art_pack_reads_outside_assets: ['baked/gone.json'] });
  rmSync(root, { recursive: true });
});

test('row 23: a read that is not a literal name fails as one the list cannot name', () => {
  const root = tree_reading(READS + 'const e = json(path_of(k));\n');
  assert.match(outside_check(root, { art_pack_reads_outside_assets: LISTED }).failures[0], /1 file\(s\) in a way row 23 cannot name/);
  rmSync(root, { recursive: true });
});

// A temp tree whose palette source has the ranges the test gives.
function tree_with_ranges(ranges) {
  const root = mkdtempSync(join(tmpdir(), 'check-assets-'));
  mkdirSync(join(root, 'assets', 'walk'), { recursive: true });
  writeFileSync(join(root, 'assets', 'walk', 'palette.json'), JSON.stringify({ format: 1, tables: {}, ranges }));
  return root;
}

const RANGE = (name, spans) => ({ name, spans, for: 'a use', writer: 'a writer' });

test('the palette: ranges that cover 0 to 255 once each are green, and a tree without the source has nothing to say', () => {
  const root = tree_with_ranges([RANGE('core', [[0, 47]]), RANGE('rest', [[48, 250], [251, 255]]), RANGE('none', [])]);
  assert.deepEqual(palette_check(root), []);
  assert.deepEqual(palette_check(tree_reading('')), []);
  rmSync(root, { recursive: true });
});

test('the palette: the kinds range is the numbers the creature table says their colours take', () => {
  const root = tree_with_ranges([RANGE('core', [[0, 141], [143, 255]]), RANGE('kinds', [[142, 142]])]);
  mkdirSync(join(root, 'assets', 'creature'), { recursive: true });
  const tables = (at) => JSON.stringify({ format: 1, tables: { 'creature/palette-extra_at': at } });
  writeFileSync(join(root, 'assets', 'creature', 'tables.json'), tables([142]));
  assert.deepEqual(palette_check(root), []);
  writeFileSync(join(root, 'assets', 'creature', 'tables.json'), tables([142, 145]));
  assert.match(palette_check(root).join(), /range "kinds" is 142; the numbers the kinds' colours take .* are 142,145/);
  rmSync(root, { recursive: true });
});

test('the palette: a number in two ranges, a number in none and a range with no use or writer fail', () => {
  const twice = tree_with_ranges([RANGE('core', [[0, 48]]), RANGE('rest', [[48, 255]])]);
  assert.match(palette_check(twice).join(), /numbers in two ranges: 48 \(core and rest\)/);
  const left = tree_with_ranges([RANGE('core', [[0, 47]]), RANGE('rest', [[49, 255]])]);
  assert.match(palette_check(left).join(), /numbers in no range .*: 48$/);
  const bare = tree_with_ranges([{ name: 'all', spans: [[0, 255]], for: '', writer: 'nobody' }]);
  assert.match(palette_check(bare).join(), /range "all" has no `for`/);
  for (const root of [twice, left, bare]) rmSync(root, { recursive: true });
});
