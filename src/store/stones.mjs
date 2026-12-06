// The reader of a seed's stones.bin (a pack, docs/place-format-2.md 'The seed's other files'; land/seed-pack.mjs writes it): its tables
// become the record of state/stones.mjs, once, when the realm is read, as views of the file's bytes (which stay alive with the record).
// The bytes come in from the caller; a file that is not whole comes back as an error code, never a throw. A seed with no file (null) has
// no far stones: the warm choice then reads the places the game holds only.
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_FIT_SETS, STONES_MAX } from '../data/stones.mjs';
import { FAR_STONE_IDS } from '../data/far.mjs';
import { PACK_STONES } from '../data/pack-file.mjs';
import {
  STONES_T_HAS, STONES_T_W, STONES_T_H, STONES_T_SIDES, STONES_T_BY, STONES_T_FIT_N, STONES_T_FIRST, STONES_T_ID, STONES_T_X, STONES_T_Y,
  STONES_T_CH, STONES_TABLES,
} from '../data/seed-file.mjs';
import { pack_new, pack_open_n, pack_table, pack_table_of, PACK_OK } from './pack.mjs';

export const STONES_OK = 0;
export const STONES_ERR_FORMAT = 1;   // not a stones pack
export const STONES_ERR_SIZE = 2;     // a table is not the length the game is built for, or a fit starts past the last stone

// The tables a stones pack holds a thing a cell has of: the record's field, the table's number, how many numbers a cell has.
const CELL_TABLES = [
  ['has', STONES_T_HAS, 1], ['w', STONES_T_W, 1], ['h', STONES_T_H, 1], ['sides', STONES_T_SIDES, 4], ['by', STONES_T_BY, STONES_FIT_SETS],
  ['fit_n', STONES_T_FIT_N, 1], ['first', STONES_T_FIRST, STONES_FIT_SETS + 1],
];
// The tables of the stones themselves, one number each: the stone's number, its tile and the charge.
const STONE_TABLES = [['id', STONES_T_ID], ['x', STONES_T_X], ['y', STONES_T_Y], ['ch', STONES_T_CH]];

// The pack's tables as views, by the record's field names, or null when one is missing, is not the length the game is built for, or a
// fit starts past the last stone.
function stones_tables(pack) {
  const tables = {};
  for (const [field, id, per_cell] of CELL_TABLES) tables[field] = pack_table_of(pack, id, MAP_CELLS * per_cell);
  const stone_numbers = pack_table(pack, STONES_T_ID);
  if (stone_numbers === null || stone_numbers.length > STONES_MAX) return null;
  for (const [field, id] of STONE_TABLES) tables[field] = pack_table_of(pack, id, stone_numbers.length);
  if (Object.values(tables).some((table) => table === null)) return null;
  // the far-place record keeps a stone's charge by its number (state/far.mjs): a number it has no room for is not a file the game reads
  if (!tables.id.every((id) => id < FAR_STONE_IDS)) return null;
  return tables.first.every((at) => at <= stone_numbers.length) ? tables : null;
}

// bytes: the seed's stones.bin, or null for none. stones: the record to fill (state/stones.mjs stones_new). This is the one writer of the
// record. Returns STONES_OK or the code it failed with.
export function stones_load(stones, bytes) {
  if (bytes === null || bytes === undefined) return STONES_OK;
  const pack = pack_new();
  if (pack_open_n(bytes, PACK_STONES, STONES_TABLES, pack) !== PACK_OK) return STONES_ERR_FORMAT;
  const tables = stones_tables(pack);
  if (tables === null) return STONES_ERR_SIZE;
  Object.assign(stones, tables, { count: tables.id.length });
  return STONES_OK;
}
