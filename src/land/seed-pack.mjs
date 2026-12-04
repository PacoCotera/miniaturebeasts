// The seed's four files packed (docs/place-format-2.md, 'The seed's other files'): each baker's record (the object it makes before it
// writes JSON) made into the bytes of a pack of docs/art-format.md through land/pack-write.mjs. It is in land/ because the Station writes
// these packs. Pure: a record in, bytes in `packer.out[0 .. packer.size)` out, no file touched. It never clips a number and never throws:
// what the tables have no room for is refused with a code and the name of the field in `packer.field`.
// The tables are the record's lists laid out the way the game reads them, so a reader makes no list: a thing a cell has is a table of
// MAP_CELLS, a list of lists is where each starts and the numbers end to end (data/seed-file.mjs numbers every table). A list in a record
// is an Array, as the baker's JSON makes it.
import { MAP_CELLS, MAP_BLOCKS, CORE_COLOURS, START_MAX, REACH_MAX, NAMED_MAX } from '../data/expedition.mjs';
import { ID_MAX } from '../data/night.mjs';
import { CR_MAX } from '../data/save-limits.mjs';
import { STONES_FIT_SETS, STONES_MAX } from '../data/stones.mjs';
import { PACK_KIND_TABLE, PACK_REALM, PACK_MANIFEST, PACK_ROAM, PACK_STONES } from '../data/pack-file.mjs';
import {
  SEED_HEAD_WIDE, REALM_T_HEAD, REALM_T_LAND, REALM_T_PASS, REALM_T_ISLAND, REALM_T_WATER, REALM_T_BLOCKS, REALM_T_FADE, REALM_T_START,
  REALM_T_REACH_AT, REALM_T_REACH, REALM_T_NAMED_AT, REALM_T_NAMED, REALM_T_COLOURS, REALM_COLOURS, MANIFEST_T_HEAD, MANIFEST_T_HAS,
  MANIFEST_T_SIDES, MANIFEST_T_WAYS, MANIFEST_T_LOIKA_AT, MANIFEST_T_LOIKA, MANIFEST_WAYS_BITS, ROAM_T_HEAD, ROAM_T_EDGE,
  ROAM_T_CREATURES, ROAM_FIELDS, STONES_T_HEAD, STONES_T_HAS, STONES_T_W, STONES_T_H, STONES_T_SIDES, STONES_T_BY, STONES_T_FIT_N,
  STONES_T_FIRST, STONES_T_ID, STONES_T_X, STONES_T_Y, STONES_T_CH,
} from '../data/seed-file.mjs';
import { pack_write, pack_size, PACK_WRITE_OK } from './pack-write.mjs';

export const SEED_PACK_OK = 0;
export const SEED_PACK_ERR_SHAPE = 1;   // a list or a key is missing, or a list is not the length the file needs
export const SEED_PACK_ERR_COUNT = 2;   // more starts, reached or named cells, ways, creatures, fits or stones than the game holds
export const SEED_PACK_ERR_RANGE = 3;   // a number is not whole or does not fit its table's width
export const SEED_PACK_ERR_ROOM = 4;    // the packed file is longer than `packer.out`

const OUT_BYTES = 65536;                // the largest of the four is the stones': at most 320 cells of 24 bytes and 1,280 stones of 4
const SIDES = 4;                        // N, S, W, E
const NO_PLACE = { sides: [0, 0, 0, 0], ways: [], loika: [] };   // what a cell with no place lays in the manifest's tables

// The record a seed is packed in, made once.
export function seedpack_new() {
  return { out: new Uint8Array(OUT_BYTES), size: 0, field: '' };
}

function fail(packer, code, field) {
  packer.field = field;
  return code;
}

// `checks` is a list of [refused, code, field]: the first with `refused` true is the answer, else SEED_PACK_OK. Every `refused` is made
// before any is looked at, so each must be safe on a record with a key missing (length_of, cell_ok).
function first_fail(packer, checks) {
  for (const [refused, code, field] of checks) if (refused) return fail(packer, code, field);
  return SEED_PACK_OK;
}

// The length of a list, -1 for a thing that is no list.
function length_of(list) {
  return Array.isArray(list) ? list.length : -1;
}

// Is `cell` a cell of the map?
function cell_ok(cell) {
  return Number.isInteger(cell) && cell >= 0 && cell < MAP_CELLS;
}

// Does every number of the list fit `wide` bytes?
function fits_width(numbers, wide) {
  const top = wide === 4 ? 4294967295 : (1 << (8 * wide)) - 1;
  return numbers.every((number) => Number.isInteger(number) && number >= 0 && number <= top);
}

// Table `id` of `entries`, `wide` bytes a number. Refuses a list that is missing, or a number that is not whole or does not fit.
function table_put(packer, entries, spec) {
  const [id, field, wide, numbers] = spec;
  if (length_of(numbers) < 0) return fail(packer, SEED_PACK_ERR_SHAPE, field);
  if (!fits_width(numbers, wide)) return fail(packer, SEED_PACK_ERR_RANGE, field);
  entries[id] = { kind: PACK_KIND_TABLE, wide, w: 0, h: 0, dx: 0, dy: 0, numbers };
  return SEED_PACK_OK;
}

// The tables of `specs` ([id, field, wide, numbers, count]; `count` is the length the table must have, -1 for any) into `entries` by
// their numbers; the first refusal is the answer.
function tables_put(packer, entries, specs) {
  for (const spec of specs) {
    if (spec[4] >= 0 && length_of(spec[3]) !== spec[4]) return fail(packer, SEED_PACK_ERR_SHAPE, spec[1]);
    const code = table_put(packer, entries, spec);
    if (code !== SEED_PACK_OK) return code;
  }
  return SEED_PACK_OK;
}

// The entries made into the family's pack in packer.out.
function finish(packer, family, entries) {
  packer.size = pack_size(entries);
  if (pack_write(family, entries, packer.out) === PACK_WRITE_OK) return SEED_PACK_OK;
  return fail(packer, packer.size > packer.out.length ? SEED_PACK_ERR_ROOM : SEED_PACK_ERR_RANGE, 'pack');
}

// A list of lists as two tables: `flat.at` is where each list starts (one more number than lists), `flat.numbers` the lists end to end.
// Returns SEED_PACK_OK, or a code with packer.field when a list is missing or has more than `most` numbers.
function flat_make(packer, field, lists, most, flat) {
  flat.at = [0];
  flat.numbers = [];
  for (const list of lists) {
    const code = first_fail(packer, [
      [length_of(list) < 0, SEED_PACK_ERR_SHAPE, field], [length_of(list) > most, SEED_PACK_ERR_COUNT, field],
    ]);
    if (code !== SEED_PACK_OK) return code;
    flat.numbers.push(...list);
    flat.at.push(flat.numbers.length);
  }
  return SEED_PACK_OK;
}

// The realm of one seed (parity/bake-realm.mjs): { seed, land, pass, island, water, blocks, fade, start_places, reach, named, colours },
// reach and named by start cell. The keys the game does not read (range, cell_px, about, reference, bark, mist, yellow) are not carried.
export function realm_pack(packer, rec) {
  const starts = rec.start_places;
  let code = first_fail(packer, [
    [length_of(starts) < 0, SEED_PACK_ERR_SHAPE, 'start_places'], [!rec.reach, SEED_PACK_ERR_SHAPE, 'reach'],
    [!rec.named, SEED_PACK_ERR_SHAPE, 'named'], [!rec.colours, SEED_PACK_ERR_SHAPE, 'colours'],
    [length_of(starts) > START_MAX, SEED_PACK_ERR_COUNT, 'start_places'],
  ]);
  if (code !== SEED_PACK_OK) return code;
  const reach = { at: [], numbers: [] };
  const named = { at: [], numbers: [] };
  code = flat_make(packer, 'reach', starts.map((cell) => rec.reach[cell]), REACH_MAX, reach);
  if (code === SEED_PACK_OK) code = flat_make(packer, 'named', starts.map((cell) => rec.named[cell]), NAMED_MAX, named);
  if (code !== SEED_PACK_OK) return code;
  const entries = [];
  code = tables_put(packer, entries, [
    [REALM_T_HEAD, 'seed', SEED_HEAD_WIDE, [rec.seed], 1],
    [REALM_T_LAND, 'land', 1, rec.land, MAP_CELLS], [REALM_T_PASS, 'pass', 1, rec.pass, MAP_CELLS],
    [REALM_T_ISLAND, 'island', 1, rec.island, MAP_CELLS], [REALM_T_WATER, 'water', 1, rec.water, MAP_CELLS],
    [REALM_T_BLOCKS, 'blocks', 1, rec.blocks, MAP_CELLS * MAP_BLOCKS], [REALM_T_FADE, 'fade', 1, rec.fade, CORE_COLOURS],
    [REALM_T_START, 'start_places', 2, starts, -1],
    [REALM_T_REACH_AT, 'reach', 2, reach.at, -1], [REALM_T_REACH, 'reach', 2, reach.numbers, -1],
    [REALM_T_NAMED_AT, 'named', 2, named.at, -1], [REALM_T_NAMED, 'named', 2, named.numbers, -1],
    [REALM_T_COLOURS, 'colours', 1, REALM_COLOURS.map((name) => rec.colours[name]), -1],
  ]);
  return code === SEED_PACK_OK ? finish(packer, PACK_REALM, entries) : code;
}

// Is the list a list of ways in, each 0 (shut) or 1 (open)?
function ways_ok(ways) {
  return length_of(ways) >= 0 && ways.every((way) => way === 0 || way === 1);
}

// One manifest place, as the baker made it: its cell, its Loikas, its ways in as 0 or 1 each and the kind of its four sides.
function manifest_row_check(packer, row) {
  return first_fail(packer, [
    [!cell_ok(row.cell), SEED_PACK_ERR_RANGE, 'cell'], [length_of(row.sides) !== SIDES, SEED_PACK_ERR_SHAPE, 'sides'],
    [length_of(row.ways) < 0, SEED_PACK_ERR_SHAPE, 'ways'], [length_of(row.loika) < 0, SEED_PACK_ERR_SHAPE, 'loika'],
    [length_of(row.ways) > MANIFEST_WAYS_BITS, SEED_PACK_ERR_COUNT, 'ways'], [!ways_ok(row.ways), SEED_PACK_ERR_RANGE, 'ways'],
  ]);
}

// The places of `rec.places` ({ <id>: row }) in a list by cell, null for a cell with none. The id is not carried: the cell is the place.
function manifest_rows(packer, rec, rows) {
  for (const row of Object.values(rec.places)) {
    const code = manifest_row_check(packer, row);
    if (code !== SEED_PACK_OK) return code;
    if (rows[row.cell] !== null) return fail(packer, SEED_PACK_ERR_SHAPE, 'cell');
    rows[row.cell] = row;
  }
  return SEED_PACK_OK;
}

// The manifest's tables by cell from its places by cell: a cell with no place is 0 in every table and has no Loika.
function manifest_lay(rows, by_cell) {
  for (const row of rows) {
    const place = row === null ? NO_PLACE : row;
    by_cell.has.push(Number(row !== null));
    by_cell.loika_at.push(by_cell.loika.length);
    by_cell.sides.push(...place.sides);
    by_cell.ways.push(place.ways.reduce((bits, way, bit) => bits | (way << bit), 0));
    by_cell.loika.push(...place.loika);
  }
  by_cell.loika_at.push(by_cell.loika.length);
}

// The manifest of one seed (tools/bake-creatures.mjs): { seed, places }. A place with no `sides` is refused: the bridge gives an older
// manifest its rule.
export function manifest_pack(packer, rec) {
  if (!rec.places) return fail(packer, SEED_PACK_ERR_SHAPE, 'places');
  const rows = new Array(MAP_CELLS).fill(null);
  let code = manifest_rows(packer, rec, rows);
  if (code !== SEED_PACK_OK) return code;
  const by_cell = { has: [], sides: [], ways: [], loika_at: [], loika: [] };
  manifest_lay(rows, by_cell);
  if (by_cell.loika.some((id) => id >= ID_MAX)) return fail(packer, SEED_PACK_ERR_RANGE, 'loika');
  const entries = [];
  code = tables_put(packer, entries, [
    [MANIFEST_T_HEAD, 'seed', SEED_HEAD_WIDE, [rec.seed], 1], [MANIFEST_T_HAS, 'has', 1, by_cell.has, MAP_CELLS],
    [MANIFEST_T_SIDES, 'sides', 1, by_cell.sides, MAP_CELLS * SIDES], [MANIFEST_T_WAYS, 'ways', 2, by_cell.ways, MAP_CELLS],
    [MANIFEST_T_LOIKA_AT, 'loika', 2, by_cell.loika_at, MAP_CELLS + 1], [MANIFEST_T_LOIKA, 'loika', 2, by_cell.loika, -1],
  ]);
  return code === SEED_PACK_OK ? finish(packer, PACK_MANIFEST, entries) : code;
}

// Is the list a list of creatures, each ROAM_FIELDS numbers?
function creatures_ok(creatures) {
  return length_of(creatures) >= 0 && creatures.every((row) => length_of(row) === ROAM_FIELDS);
}

// The roam of one seed (tools/bake-roam.mjs): { seed, gate, edge, cr }, `cr` a list of ROAM_FIELDS numbers a creature, laid in one table.
export function roam_pack(packer, rec) {
  const code = first_fail(packer, [
    [length_of(rec.cr) < 0, SEED_PACK_ERR_SHAPE, 'cr'], [length_of(rec.cr) > CR_MAX, SEED_PACK_ERR_COUNT, 'cr'],
    [!creatures_ok(rec.cr), SEED_PACK_ERR_SHAPE, 'cr'],
  ]);
  if (code !== SEED_PACK_OK) return code;
  const entries = [];
  const made = tables_put(packer, entries, [
    [ROAM_T_HEAD, 'seed', SEED_HEAD_WIDE, [rec.seed, rec.gate], 2], [ROAM_T_EDGE, 'edge', 1, rec.edge, 2 * MAP_CELLS],
    [ROAM_T_CREATURES, 'cr', 2, rec.cr.flat(), -1],
  ]);
  return made === SEED_PACK_OK ? finish(packer, PACK_ROAM, entries) : made;
}

// Is the list a list of stones, each [number, x, y, ch]?
function stones_ok(stones) {
  return length_of(stones) >= 0 && stones.every((stone) => length_of(stone) === 4);
}

// Is the list a list of fits, each a list of stones?
function fits_ok(fits) {
  return length_of(fits) >= 0 && fits.every(stones_ok);
}

// One cell's entry of the stones, as the baker made it: { cell, w, h, sides, by, fits }, `fits` a list of fits each a list of
// [number, x, y, ch]; `by` the sixteen picks, or an empty list for a place with one fit.
function stones_cell_check(packer, far) {
  return first_fail(packer, [
    [!cell_ok(far.cell), SEED_PACK_ERR_RANGE, 'cell'], [length_of(far.sides) !== SIDES, SEED_PACK_ERR_SHAPE, 'sides'],
    [length_of(far.by) < 0, SEED_PACK_ERR_SHAPE, 'by'], [length_of(far.by) > STONES_FIT_SETS, SEED_PACK_ERR_COUNT, 'by'],
    [length_of(far.fits) < 0, SEED_PACK_ERR_SHAPE, 'fits'], [length_of(far.fits) > STONES_FIT_SETS, SEED_PACK_ERR_COUNT, 'fits'],
    [!fits_ok(far.fits), SEED_PACK_ERR_SHAPE, 'fits'],
  ]);
}

// The cell's lists into the stones' tables, as state/stones.mjs stones_far_put laid them in the record: fit f of the cell starts at
// first[cell * (STONES_FIT_SETS + 1) + f], and the fits after the last start where the stones end.
function stones_cell_lay(tables, far) {
  const { cell, fits } = far;
  tables.has[cell] = 1;
  tables.w[cell] = far.w;
  tables.h[cell] = far.h;
  tables.sides.splice(cell * SIDES, SIDES, ...far.sides);
  tables.by.splice(cell * STONES_FIT_SETS, far.by.length, ...far.by);
  tables.fit_n[cell] = fits.length;
  const base = cell * (STONES_FIT_SETS + 1);
  fits.forEach((fit, number) => {
    tables.first[base + number] = tables.id.length;
    for (const [id, x, y, charge] of fit) {
      tables.id.push(id);
      tables.x.push(x);
      tables.y.push(y);
      tables.ch.push(charge);
    }
  });
  tables.first.fill(tables.id.length, base + fits.length, base + STONES_FIT_SETS + 1);
}

function stones_tables_new() {
  const cells = (count) => new Array(MAP_CELLS * count).fill(0);
  return {
    has: cells(1), w: cells(1), h: cells(1), sides: cells(SIDES), by: cells(STONES_FIT_SETS), fit_n: cells(1),
    first: cells(STONES_FIT_SETS + 1), id: [], x: [], y: [], ch: [],
  };
}

// Every cell of the record laid into `tables`; a cell twice is refused.
function stones_cells_lay(packer, tables, cells) {
  for (const far of cells) {
    const code = stones_cell_check(packer, far);
    if (code !== SEED_PACK_OK) return code;
    if (tables.has[far.cell] === 1) return fail(packer, SEED_PACK_ERR_SHAPE, 'cell');
    stones_cell_lay(tables, far);
  }
  return SEED_PACK_OK;
}

// The stones of one seed (tools/bake-stones.mjs): { seed, cells }. The tables are the lists of state/stones.mjs stones_new; a cell with no
// entry has 0 in every one.
export function stones_pack(packer, rec) {
  if (length_of(rec.cells) < 0) return fail(packer, SEED_PACK_ERR_SHAPE, 'cells');
  const tables = stones_tables_new();
  let code = stones_cells_lay(packer, tables, rec.cells);
  if (code === SEED_PACK_OK && tables.id.length > STONES_MAX) code = fail(packer, SEED_PACK_ERR_COUNT, 'fits');
  if (code !== SEED_PACK_OK) return code;
  const entries = [];
  code = tables_put(packer, entries, [
    [STONES_T_HEAD, 'seed', SEED_HEAD_WIDE, [rec.seed], 1], [STONES_T_HAS, 'has', 1, tables.has, -1], [STONES_T_W, 'w', 1, tables.w, -1],
    [STONES_T_H, 'h', 1, tables.h, -1], [STONES_T_SIDES, 'sides', 1, tables.sides, -1], [STONES_T_BY, 'by', 1, tables.by, -1],
    [STONES_T_FIT_N, 'fit_n', 1, tables.fit_n, -1], [STONES_T_FIRST, 'first', 2, tables.first, -1], [STONES_T_ID, 'id', 1, tables.id, -1],
    [STONES_T_X, 'x', 1, tables.x, -1], [STONES_T_Y, 'y', 1, tables.y, -1], [STONES_T_CH, 'ch', 1, tables.ch, -1],
  ]);
  return code === SEED_PACK_OK ? finish(packer, PACK_STONES, entries) : code;
}
